#!/usr/bin/env sh
set -eu

IMAGE="${IMAGE:-ghcr.io/techgardeners/atlarium-mcp}"
PACKAGE_VERSION="$(node -p "require('./package.json').version")"
if [ -z "${TAG:-}" ]; then
  SOURCE_REVISION="$(git rev-parse --verify --short=12 HEAD 2>/dev/null || true)"
  if [ -z "$SOURCE_REVISION" ]; then
    printf "Unable to derive an immutable image tag from Git; set TAG explicitly.\n" >&2
    exit 1
  fi
  TAG="${PACKAGE_VERSION}-${SOURCE_REVISION}"
else
  TAG="$TAG"
fi
PLATFORM="${PLATFORM:-linux/amd64}"
NAMESPACE="${NAMESPACE:-atlarium-mcp}"
KUSTOMIZE_DIR="${KUSTOMIZE_DIR:-deploy/kubernetes}"
PUBLIC_BASE_URL="${PUBLIC_BASE_URL:-https://mcp.atlarium.bio}"
PUSH_IMAGE="${PUSH_IMAGE:-false}"
DEPLOY_KUBERNETES="${DEPLOY_KUBERNETES:-false}"
VALIDATE_PUBLIC="${VALIDATE_PUBLIC:-false}"
DOCKER_BIN="${DOCKER_BIN:-docker}"

run() {
  printf "\n==> %s\n" "$*"
  "$@"
}

if ! "$DOCKER_BIN" info >/dev/null 2>&1; then
  printf "Docker is unavailable. Start Docker Desktop (or set DOCKER_BIN to a compatible running client) and rerun the pipeline.\n" >&2
  exit 1
fi

printf "==> immutable image tag %s\n" "$TAG"

run pnpm lint
run pnpm test
run pnpm build
run pnpm audit:prod

# Neo's default bridge cannot resolve npm. Use a temporary builder on the
# isolated outbound bridge provisioned by Aquarium, without changing defaults.
if [ "${DOCKER_HOST:-}" = "ssh://neo" ]; then
  network=aquarium-release-build
  spec='{{.Driver}} {{.Internal}} {{index .Options "com.docker.network.bridge.enable_icc"}}'
  if [ "$("$DOCKER_BIN" network inspect "$network" --format "$spec")" != "bridge false false" ]; then
    printf "On Neo, provision %s as an outbound Docker bridge with com.docker.network.bridge.enable_icc=false.\n" "$network" >&2
    exit 1
  fi
  builder="atlarium-mcp-$(date +%s)-$$"
  run "$DOCKER_BIN" buildx create --name "$builder" --driver docker-container --driver-opt "network=$network" "$DOCKER_HOST"
  trap '"$DOCKER_BIN" buildx rm "$builder" || printf "Remove temporary builder %s on Neo.\n" "$builder" >&2' EXIT
  export BUILDX_BUILDER="$builder"
fi

if [ "$PUSH_IMAGE" = "true" ]; then
  if inspect_output="$("$DOCKER_BIN" buildx imagetools inspect "$IMAGE:$TAG" 2>&1)"; then
    printf "\nRefusing to overwrite immutable image tag %s:%s.\n" "$IMAGE" "$TAG" >&2
    exit 1
  fi
  case "$inspect_output" in
    *"not found"*|*"manifest unknown"*) ;;
    *)
      printf "\nUnable to prove image tag %s:%s is unused:\n%s\n" "$IMAGE" "$TAG" "$inspect_output" >&2
      exit 1
      ;;
  esac
  run "$DOCKER_BIN" buildx build --platform "$PLATFORM" -t "$IMAGE:$TAG" --push .
else
  run "$DOCKER_BIN" buildx build --platform "$PLATFORM" -t "$IMAGE:$TAG" --load .
fi

if [ "$DEPLOY_KUBERNETES" = "true" ]; then
  run kubectl apply -k "$KUSTOMIZE_DIR"
  run kubectl -n "$NAMESPACE" set image deployment/atlarium-mcp atlarium-mcp="$IMAGE:$TAG"
  run kubectl -n "$NAMESPACE" rollout status deployment/atlarium-mcp --timeout=180s
fi

if [ "$VALIDATE_PUBLIC" = "true" ]; then
  run curl -fsS "$PUBLIC_BASE_URL/health"
  run curl -fsS "$PUBLIC_BASE_URL/.well-known/mcp/server-card.json"
  run pnpm mcp:conformance:public
  run pnpm mcp:validate:public
fi
