import { useState } from "react";
import { asRecord, imageFor, type DataRecord } from "./data";

const labels = {
  it: ["Qual è la specie?", "Da dove proviene?", "Trova le coppie", "Ricomponi la foto", "Completato", "Avanti", "Soluzione"],
  en: ["Which species is it?", "Where is it from?", "Find matching pairs", "Reassemble the photo", "Complete", "Next", "Answer"],
  es: ["¿Qué especie es?", "¿De dónde procede?", "Encuentra las parejas", "Reconstruye la foto", "Completado", "Siguiente", "Solución"],
};

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function Photo({ item, alt }: { item: DataRecord; alt: string }) {
  const src = imageFor(item);
  return src ? <img src={src} alt={alt} /> : null;
}

export function Practice({ data, language }: { data: DataRecord; language: keyof typeof labels }) {
  const [identify, origin, pairs, puzzle, complete, next, solution] = labels[language];
  const [step, setStep] = useState(0);
  const [choice, setChoice] = useState<string>();
  const [score, setScore] = useState(0);
  const [tiles, setTiles] = useState(() => array(data.tiles).map(Number));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  if (data.mode === "PUZZLE_15") {
    const item = asRecord(data.species);
    const image = imageFor(item);
    const gap = tiles.indexOf(15);
    const solved = tiles.every((value, index) => index === value);
    return <section className="practice">
      <h1>{solved ? complete : puzzle}</h1>
      <p>{String(item.displayName)}</p>
      <div className="practice-board">
        {tiles.map((tile, index) => {
          const adjacent = Math.abs((gap % 4) - (index % 4)) + Math.abs(Math.floor(gap / 4) - Math.floor(index / 4)) === 1;
          if (tile === 15 && !solved) return <span key={tile} />;
          return <button key={tile} type="button" disabled={!adjacent || solved} onClick={() => {
            const moved = tiles.slice();
            moved[index] = 15;
            moved[gap] = tile;
            setTiles(moved);
          }}>
            {image && <img alt="" className="tile" src={image} style={{ left: -(tile % 4) * 100 + "%", top: -Math.floor(tile / 4) * 100 + "%" }} />}
            <span>{tile + 1}</span>
          </button>;
        })}
      </div>
      <small>{String(item.imageCredit ?? "")}</small>
    </section>;
  }
  if (data.mode === "MEMORY") {
    const deck = asRecord(data.deck);
    const cards = array(deck.speciesIdsByCard);
    const species = array(deck.species).map(asRecord);
    return <section className="practice">
      <h1>{matched.length === cards.length ? complete : pairs}</h1>
      <div className="practice-board">
        {cards.map((id, index) => {
          const shown = open.includes(index) || matched.includes(index);
          const item = species.find(candidate => candidate.id === id) ?? {};
          return <button type="button" key={index} disabled={shown} onClick={() => {
            if (open.length === 1 && cards[open[0]!] === id) {
              setMatched([...matched, ...open, index]);
              setOpen([]);
            } else setOpen(open.length === 1 ? [...open, index] : [index]);
          }}>
            {shown ? <><Photo item={item} alt={String(item.displayName)} /><span>{String(item.displayName)}</span></> : index + 1}
          </button>;
        })}
      </div>
      <p role="status">{matched.length / 2} / {cards.length / 2}</p>
      {open.length === 2 && <button type="button" onClick={() => setOpen([])}>{next}</button>}
    </section>;
  }
  const questions = array(data.questions);
  if (step >= questions.length) return <h1>{complete} · {score} / {questions.length}</h1>;
  const question = asRecord(questions[step]);
  const choices = array(question.choices).map(asRecord);
  const answerIndex = choices.findIndex(option => option.id === question.answer_id);
  const heading = data.mode === "PHOTO_NAME" ? identify : data.mode === "PHOTO_ORIGIN" ? origin : String(question.prompt);
  return <section className="practice">
    <p>{step + 1} / {questions.length}</p>
    <h1>{heading}</h1>
    <Photo item={question} alt={heading ?? ""} />
    <div className="practice-choices">
      {choices.map((option, i) => <button type="button" key={String(option.id)} disabled={choice !== undefined} onClick={() => {
        setChoice(String(option.id));
        if (option.id === question.answer_id) setScore(score + 1);
      }}>
        {data.mode === "NAME_PHOTO" ? <><Photo item={option} alt={String(i + 1)} />{i + 1}</> : String(option.label)}
      </button>)}
    </div>
    {choice !== undefined && <>
      <p role="status">{choice === question.answer_id ? "✓" : "×"} {solution} · {data.mode === "NAME_PHOTO" ? answerIndex + 1 : String(choices[answerIndex]?.label)}</p>
      <button type="button" onClick={() => { setChoice(undefined); setStep(step + 1); }}>{next}</button>
    </>}
    <small>{String(question.imageCredit ?? "")}</small>
  </section>;
}
