"""Build the OpenAI upload for the existing Atlarium plugin, without credentials."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
submission = json.loads((root / "chatgpt-app-submission.json").read_text())
app = submission["app_info"]
registry = json.loads((root / "config/distribution-registry.json").read_text())["release"]
version = json.loads((root / "package.json").read_text())["version"]
assert version == (registry["candidateVersion"] or registry["version"])
assert len(submission["tools"]) == registry["tools"]

interface = {
    "displayName": app["display_name"],
    "shortDescription": app["subtitle"],
    "longDescription": app["description"],
    "developerName": "Tech Gardeners",
    "category": "Education & Research",
    "websiteURL": "https://atlarium.bio/en/mcp",
    "supportURL": "https://atlarium.bio/en/contact",
    "privacyPolicyURL": "https://atlarium.bio/en/privacy",
    "termsOfServiceURL": "https://atlarium.bio/en/terms",
    "logo": "./assets/icon.png",
    "composerIcon": "./assets/icon.png",
    "defaultPrompt": [
        "Find the habitat requirements for a leopard gecko in the Atlas.",
        "Estimate the weight of a 60 × 30 × 40 cm aquarium with 6 mm glass.",
        "Start a fish identification quiz and reveal each answer after I guess.",
    ],
}
positive = [
    dict(description=c["description"], prompt=c["user_prompt"],
         tools_triggered=c["tools_triggered"], expected_behavior=c["expected_output"])
    for c in submission["test_cases"]
]
positive.append(dict(
    description="Estimate rectangular tank weight",
    prompt="Use Atlarium to estimate the weight of a 60 × 30 × 40 cm rectangular tank with 6 mm glass.",
    tools_triggered="calculate_tank_weight",
    expected_behavior="Return 72 liters gross volume, water and glass weight estimates and advisory glass panel sizing.",
))
negative = [dict(description=c["description"], prompt=c["user_prompt"])
            for c in submission["negative_test_cases"]]
metadata = {
    "interface": interface,
    "review": {"test_cases": {"positive": positive, "negative": negative}},
    "publication": {"release_notes": (
        "Adds the species Atlas, brand profiles, biological issue references, habitat recommendations "
        "and five practice modes. Expands glass and marine compatibility estimates and fixes widget startup."
    )},
}
package = {
    "$schema": "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    "name": "app-6a35eab587e48191a040c53abb2cd287",
    "version": version,
    "description": app["description"],
    "author": {"name": interface["developerName"]},
    "extensions": {"com.openai": metadata},
}
mcp = {
    "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
    "mcpServers": {"atlarium": {"type": "streamable-http", "url": registry["endpoint"]}},
}
target = root / "tmp" / f"atlarium-openai-{version}.zip"
target.parent.mkdir(exist_ok=True)
with ZipFile(target, "w", ZIP_DEFLATED) as archive:
    archive.writestr("plugin.json", json.dumps(package))
    archive.writestr("mcp.json", json.dumps(mcp))
    archive.write(root / "docs/assets/chatgpt-app-icon.png", "assets/icon.png")
print(target)
