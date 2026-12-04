// Phone voice typing often writes numbers as words: "bed two", "one sixty eight over one twelve",
// "presha mia moja sitini na nane". The fixed rules read digits, so turn number words into digits first.

type Kind = "ones" | "teen" | "tens" | "hundred" | "mia"
const W: Record<string, [number, Kind]> = {
  zero: [0, "ones"], one: [1, "ones"], two: [2, "ones"], three: [3, "ones"], four: [4, "ones"], five: [5, "ones"],
  six: [6, "ones"], seven: [7, "ones"], eight: [8, "ones"], nine: [9, "ones"],
  ten: [10, "teen"], eleven: [11, "teen"], twelve: [12, "teen"], thirteen: [13, "teen"], fourteen: [14, "teen"],
  fifteen: [15, "teen"], sixteen: [16, "teen"], seventeen: [17, "teen"], eighteen: [18, "teen"], nineteen: [19, "teen"],
  twenty: [20, "tens"], thirty: [30, "tens"], forty: [40, "tens"], fifty: [50, "tens"], sixty: [60, "tens"],
  seventy: [70, "tens"], eighty: [80, "tens"], ninety: [90, "tens"], hundred: [100, "hundred"],
  // Kiswahili
  sifuri: [0, "ones"], moja: [1, "ones"], mbili: [2, "ones"], tatu: [3, "ones"], nne: [4, "ones"], tano: [5, "ones"],
  sita: [6, "ones"], saba: [7, "ones"], nane: [8, "ones"], tisa: [9, "ones"], kumi: [10, "tens"],
  ishirini: [20, "tens"], thelathini: [30, "tens"], arobaini: [40, "tens"], hamsini: [50, "tens"], sitini: [60, "tens"],
  sabini: [70, "tens"], themanini: [80, "tens"], tisini: [90, "tens"], mia: [100, "mia"],
}
const JOIN = new Set(["and", "na"])          // "one hundred and twelve", "kumi na mbili"
const POINT = new Set(["point", "nukta"])    // "thirty seven point two", "thelathini na saba nukta mbili"

/** Reads one number from tokens[i]; returns the value and how many tokens it used (0 = not a number). */
function readNumber(t: string[], i: number): [number, number] {
  let cur = 0, last: Kind | "" = "", j = i
  while (j < t.length) {
    const w = W[t[j]]
    if (!w) {
      // a joining word counts only between two number words: "kumi na mbili", not "pulse na ..."
      if (JOIN.has(t[j]) && last && W[t[j + 1]] && W[t[j + 1]][1] !== "mia") { j++; continue }
      break
    }
    const [v, k] = w
    if (k === "mia") {                       // Kiswahili: "mia" comes before its count, "mia mbili" = 200
      if (last) break
      const n = W[t[j + 1]]
      if (n && n[1] === "ones" && n[0] > 0) { cur += 100 * n[0]; j += 2 } else { cur += 100; j++ }
      last = "hundred"; continue
    }
    if (k === "hundred") { if (last !== "ones") break; cur = cur * 100; last = "hundred"; j++; continue }
    if (k === "ones") {
      if (last === "tens" && cur % 10 === 0) cur += v
      else if (last === "" || last === "hundred") cur += v
      else break                             // "two three": two separate numbers
    } else if (k === "teen") {
      if (last === "ones" && cur < 10) cur = cur * 100 + v   // "one twelve" said for 112
      else if (last === "" || last === "hundred") cur += v
      else break
    } else {                                 // tens
      if (last === "ones" && cur < 10) cur = cur * 100 + v   // "one sixty" said for 160
      else if (last === "" || last === "hundred") cur += v
      else if (last === "tens" && v === 10 && cur === 0) cur += v
      else break
    }
    last = k; j++
  }
  return [cur, j - i]
}

const WORD = `(?:${Object.keys(W).join("|")})`
// a run of number words with only spaces or hyphens between them; punctuation ends a run and is kept as it is
const RUN = new RegExp(`\\b${WORD}(?:[\\s-]+(?:${WORD}|and|na|point|nukta))*\\b`, "gi")

/** "Bed number two, temp thirty seven point two" → "Bed number 2, temp 37.2". Words that aren't numbers are kept as they are. */
export function wordsToDigits(text: string): string {
  return text.replace(RUN, (run) => {
    const toks = run.toLowerCase().split(/[\s-]+/)
    const out: string[] = []
    let i = 0
    while (i < toks.length) {
      const [n, used] = readNumber(toks, i)
      if (!used) { out.push(run.split(/[\s-]+/)[i]); i++; continue }   // a joining word that ended up outside a number
      let s = String(n)
      i += used
      if (POINT.has(toks[i]) && W[toks[i + 1]]?.[1] === "ones") {   // decimals are said digit by digit
        let d = ""; i++
        while (W[toks[i]]?.[1] === "ones") { d += W[toks[i]][0]; i++ }
        s += "." + d
      }
      out.push(s)
    }
    // numbers said digit by digit, like an IP number "two zero two three one": three or more single digits join up
    return out.join(" ").replace(/\b\d(?: \d){2,}\b/g, (d) => d.replace(/ /g, ""))
  })
}
