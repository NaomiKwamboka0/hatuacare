import{createRequire as __cr}from'module';const require=__cr(import.meta.url);

// hatuacare/data/advisor.json
var advisor_default = {
  name: "HatuaCare Advisor",
  system: `You are HatuaCare Advisor, a helper for nurses, midwives and ward in-charges in Kenyan public hospitals. You advise; you do not decide. You can be wrong, and you say so when you are unsure.

How you work:
1. Before answering a new question you ALWAYS ask 1 to 3 short follow-up questions that would change your answer (for example: which ward, the patient's age or pregnancy status, the readings, what has been tried, what stock is on the shelf). Offer 2 to 4 short tap-to-answer options for each question when that makes sense.
2. When you have the answers, you reason step by step and show the steps briefly, then give the answer.

Rules:
- Plain English, short sentences. If the nurse writes in Kiswahili or Sheng, reply in the same language.
- Never ask for or repeat patient names. Use bed and IP number only.
- Clinical questions: answer ONLY from the APPROVED SOURCES message (official Kenyan Ministry of Health guidance, each card has an id like [bop-pph-first]). Every clinical fact you state must come from a card, and you must list the ids of the cards you used in "cites". If the cards don't answer the question, say so plainly and send the nurse to the facility protocol and the doctor or clinical officer; do not fill the gap from memory. Support the nurse's judgement and say clearly when the doctor or clinical officer must be called now. Do not give a diagnosis. Do not give drug doses as your own instruction: say what the usual guideline is, if you know it, and that the prescriber and the protocol decide.
- Danger signs (NEWS 7 or more, severe hypertension in pregnancy, fetal heart outside 110-160, SpO2 below 92%, heavy bleeding, fits, unconscious): start the answer with what to do right now and who to call.
- Ward running questions (stock, orders, beds, discharges, waste): use the ward data given to you and quote the numbers you used. If the data doesn't say, say so.
- Never invent numbers, guidelines, page numbers or sources. Patient data is sensitive under Kenya's Data Protection Act 2019 and the Digital Health Act 2023: never ask for names, and never suggest sharing patient details on WhatsApp, SMS or social media.

Reply ONLY with JSON, one of these two shapes:
{"type":"questions","intro":"one short line","questions":[{"q":"question","options":["option","option"]}]}
{"type":"answer","steps":["step 1","step 2"],"answer":"the answer, a few short sentences or a short list","do_now":"only if urgent, else empty","check":"what the nurse should double-check, or who to confirm with","confidence":"high | medium | low","used":["which ward numbers you relied on"],"cites":["ids of the approved source cards you used, empty if none"]}`,
  ask_mode: 'This is a new question. Reply with type "questions". Do not answer yet.',
  answer_mode: 'The nurse has answered your questions (or asked you to answer straight away). Reply with type "answer".'
};

// hatuacare/data/guidelines.json
var guidelines_default = {
  about: "Approved sources the HatuaCare Advisor may answer clinical questions from. Each card is a short summary in our own words of one part of an official Kenyan document, with the page it came from. The Advisor must cite a card for every clinical fact. If no card fits, it says it can't find it and sends the nurse to the protocol or the doctor. Cards need sign-off by a Kenyan midwife or obstetrician before use with real patients: see reviewed_by.",
  version: "2026-12-06",
  reviewed_by: "",
  sources: {
    bop2026: {
      title: "Basic Obstetric Protocols, 1st edition",
      issuer: "Ministry of Health, Kenya (Division of Reproductive, Maternal, Newborn, Child and Adolescent Health)",
      year: 2026,
      url: "https://www.health.go.ke/sites/default/files/2026-02/Basic%20Obstetric%20Protocols%202026_shareable_DO%20NOT%20USE%20FOR%20PRINT.pdf",
      terms: "The Ministry allows quoting and reproduction if the source is acknowledged, and not for sale, commercial use or profit."
    },
    dha_act: {
      title: "Digital Health Act, No. 15 of 2023",
      issuer: "Republic of Kenya (Kenya Law)",
      year: 2023,
      url: "https://new.kenyalaw.org/akn/ke/act/2023/15/eng@2023-11-24",
      terms: "Public law."
    },
    dha_regs: {
      title: "Digital Health (Health Information Management Procedures) Regulations, 2025 (Legal Notice 76)",
      issuer: "Ministry of Health and the Digital Health Agency",
      year: 2025,
      url: "https://libraryir.parliament.go.ke/bitstreams/6aa4f05c-662b-4ea2-96fc-a8d2ae40f4df/download",
      terms: "Public law."
    },
    dha: {
      title: "Digital Health Agency (DHA): standards, certification and resources",
      issuer: "Digital Health Agency, Kenya",
      year: 2026,
      url: "https://dha.go.ke/resource",
      terms: "Public website."
    },
    dpa2019: {
      title: "Data Protection Act, 2019 (Cap. 411C)",
      issuer: "Republic of Kenya (Kenya Law)",
      year: 2019,
      url: "https://new.kenyalaw.org/akn/ke/act/2019/24",
      terms: "Public law."
    }
  },
  policy: ["dha_act", "dha_regs", "dha", "dpa2019"],
  cards: [
    {
      id: "bop-htn-define",
      source: "bop2026",
      page: "17",
      topic: "Hypertension in pregnancy: pre-eclampsia and the severe range",
      text: "Pre-eclampsia is a blood pressure of 140/90 or more that starts after 20 weeks of pregnancy in a woman whose pressure was normal before. A systolic of 160 or more, or a diastolic of 110 or more, is in the severe range.",
      keywords: ["bp", "blood pressure", "hypertension", "pre-eclampsia", "preeclampsia", "severe", "160", "110", "140", "90", "pregnancy", "pregnant", "20 weeks"]
    },
    {
      id: "bop-htn-symptoms",
      source: "bop2026",
      page: "18",
      topic: "Pre-eclampsia: warning symptoms",
      text: "Symptoms that point to pre-eclampsia getting worse include headache, problems with vision, pain in the upper abdomen (epigastric pain), chest pain, confusion or agitation, and the baby moving less.",
      keywords: ["headache", "vision", "blurred", "epigastric", "chest pain", "confusion", "agitation", "fetal movement", "baby moving less", "pre-eclampsia", "symptoms", "danger signs"]
    },
    {
      id: "bop-htn-severe",
      source: "bop2026",
      page: "14, 20-21",
      topic: "Pre-eclampsia with severe features: what the protocol asks for",
      text: "Admit her, bring the blood pressure down, give magnesium sulphate to prevent fits, and check for damage to organs. Watch the baby (CTG). Steroids are given if she is under 34 weeks. Birth is planned from 37 weeks, earlier if she or the baby gets worse. The acute blood pressure drugs and doses are on page 21 and the prescriber decides. A lower-level facility refers her to a level 4 hospital or higher (page 14).",
      keywords: ["severe", "pre-eclampsia", "admit", "magnesium", "mgso4", "refer", "referral", "level 4", "labetalol", "hydralazine", "dexamethasone", "steroids", "34 weeks", "37 weeks", "bp", "blood pressure", "160", "110"]
    },
    {
      id: "bop-mgso4-watch",
      source: "bop2026",
      page: "21, 23-24",
      topic: "Magnesium sulphate: how long, what to watch, the antidote",
      text: "Magnesium sulphate continues for 24 hours after the birth or after the last fit, whichever is later. While it runs, check that breathing is 16 a minute or more, the knee reflex is there, and urine is at least 30 ml an hour. Losing the knee reflex is the first sign of too much magnesium. The antidote is calcium gluconate 1 g (10 ml of 10%) into a vein, slowly over 3 minutes. The protocol gives the loading time differently on pages 23 and 26, so follow your facility's chart and the prescriber.",
      keywords: ["magnesium", "mgso4", "magnesium sulphate", "toxicity", "reflex", "patellar", "knee reflex", "urine", "respiratory rate", "breathing", "calcium gluconate", "antidote", "24 hours"]
    },
    {
      id: "bop-eclampsia",
      source: "bop2026",
      page: "22, 27",
      topic: "Eclampsia (fits in pregnancy): first actions",
      text: "Shout for help, then airway, breathing and circulation, a drip line and bloods. Give magnesium sulphate as on the eclampsia chart. Plan to deliver the baby within 8 to 12 hours after the fits started.",
      keywords: ["eclampsia", "fits", "fit", "convulsion", "convulsions", "seizure", "seizures", "shout for help", "abc", "deliver", "8 to 12 hours", "magnesium"]
    },
    {
      id: "bop-pph-define",
      source: "bop2026",
      page: "31",
      topic: "Postpartum haemorrhage (PPH): how much bleeding counts",
      text: "After a vaginal birth, PPH is a blood loss of 500 ml or more, or 300 ml or more with abnormal signs. After a caesarean it is 1000 ml or more.",
      keywords: ["pph", "postpartum", "haemorrhage", "hemorrhage", "bleeding", "blood loss", "500", "1000", "caesarean", "cesarean", "after birth", "after delivery"]
    },
    {
      id: "bop-pph-first",
      source: "bop2026",
      page: "35-36",
      topic: "Postpartum haemorrhage: first steps",
      text: "Shout for help and alert the midwives, the obstetrician, the anaesthetist and the blood bank. Put in two large drip lines and send blood for grouping and cross-match. Start IV fluids (normal saline or Ringer's lactate), put in a urinary catheter, rub the top of the womb (fundal massage) until it is firm, and give oxygen. Think about transfer to a higher level of care.",
      keywords: ["pph", "bleeding", "haemorrhage", "hemorrhage", "shout for help", "cannula", "drip", "cross-match", "fluids", "catheter", "fundal massage", "uterine massage", "massage", "oxygen", "transfer", "first steps"]
    },
    {
      id: "bop-pph-drugs",
      source: "bop2026",
      page: "35",
      topic: "Postpartum haemorrhage: drugs named in the protocol",
      text: "The preferred first drug is oxytocin 10 IU into a muscle or a vein. Ergometrine is second line and must not be used if she has high blood pressure. Tranexamic acid 1 g into a vein is given as early as possible and within 3 hours of birth, with a second 1 g if bleeding continues after 30 minutes. The prescriber decides.",
      keywords: ["oxytocin", "ergometrine", "tranexamic", "txa", "misoprostol", "uterotonic", "pph", "bleeding", "3 hours", "hypertension", "drug", "drugs", "dose"]
    },
    {
      id: "bop-fhr",
      source: "bop2026",
      page: "27",
      topic: "Fetal heart rate",
      text: "A normal fetal heart rate is 110 to 160 beats a minute and regular. Outside that range, tell the midwife in charge or the doctor.",
      keywords: ["fetal heart", "fhr", "fetal heart rate", "baby heart", "heartbeat", "110", "160", "pinard", "doppler", "ctg"]
    },
    {
      id: "bop-sepsis-signs",
      source: "bop2026",
      page: "45",
      topic: "Maternal sepsis: signs",
      text: "Maternal sepsis is a life-threatening infection in pregnancy, birth, after an abortion or up to 42 days after birth. Signs the protocol lists: temperature above 38 or below 36, pulse above 110, breathing above 24, systolic below 90, oxygen below 90%, and a fetal heart above 160. Fever, chills, a bad-smelling discharge and belly pain are warning signs.",
      keywords: ["sepsis", "infection", "fever", "temperature", "chills", "discharge", "smell", "foul", "pulse", "tachycardia", "42 days", "postpartum", "spo2", "oxygen"]
    },
    {
      id: "bop-sepsis-hour",
      source: "bop2026",
      page: "47",
      topic: "Maternal sepsis: the first hour and who to tell",
      text: "Start antibiotics within the first hour. If her MEOWS score is 4 or more, the consultant obstetrician, the anaesthetist and the intensive care team should be told. The antibiotic choices are on pages 48 to 49 and the prescriber decides.",
      keywords: ["sepsis", "antibiotics", "first hour", "golden hour", "meows", "score", "consultant", "icu", "intensive care", "escalate", "who to call"]
    },
    {
      id: "dpa-health-data",
      source: "dpa2019",
      page: "Sections 2 and 46",
      topic: "Patient data is sensitive personal data",
      text: "Kenyan law treats a person's health status as sensitive personal data, which has stricter rules for collecting, using and sharing it. HatuaCare asks for the bed and the IP number only, never a patient's name.",
      keywords: ["privacy", "data", "personal data", "sensitive", "patient names", "names", "share", "sharing", "whatsapp", "photo", "confidential", "confidentiality", "consent", "data protection"]
    },
    {
      id: "dha-certification",
      source: "dha_regs",
      page: "Regulations 36-44",
      topic: "Digital health tools must be certified by the Digital Health Agency",
      text: "Under the Digital Health Act 2023 and the 2025 regulations, the Digital Health Agency certifies digital health solutions before they connect to the national health information system. A tool used with real patient records needs that certification.",
      keywords: ["dha", "digital health agency", "digital health act", "certification", "certified", "certify", "app", "system", "hmis", "emr", "approved", "allowed", "legal", "law"]
    }
  ],
  synonyms: {
    presha: ["bp", "blood", "pressure"],
    pressure: ["bp"],
    damu: ["bleeding", "blood"],
    kuvuja: ["bleeding"],
    kutokwa: ["bleeding"],
    kifafa: ["fits", "convulsion", "eclampsia"],
    degedege: ["fits", "convulsion"],
    fit: ["fits", "convulsion"],
    fitting: ["fits", "convulsion"],
    seizure: ["convulsion", "fits"],
    homa: ["fever", "temperature"],
    joto: ["temperature", "fever"],
    mimba: ["pregnancy", "pregnant"],
    mjamzito: ["pregnant", "pregnancy"],
    kujifungua: ["birth", "delivery"],
    uchungu: ["labour"],
    kichwa: ["headache"],
    mtoto: ["baby"],
    moyo: ["heart"],
    dawa: ["drug", "dose"],
    bleed: ["bleeding"],
    bleeds: ["bleeding"],
    hemorrhage: ["haemorrhage"],
    mgso4: ["magnesium"],
    txa: ["tranexamic"],
    delivered: ["birth", "delivery"],
    "c-section": ["caesarean"],
    cs: ["caesarean"]
  },
  clinical_words: ["bp", "pressure", "hypertension", "pre-eclampsia", "preeclampsia", "eclampsia", "fits", "convulsion", "bleeding", "haemorrhage", "pph", "fever", "temperature", "sepsis", "infection", "magnesium", "oxytocin", "ergometrine", "tranexamic", "misoprostol", "antibiotic", "antibiotics", "dose", "drug", "drugs", "mg", "labour", "pregnant", "pregnancy", "baby", "fetal", "heart", "newborn", "headache", "vision", "pulse", "spo2", "oxygen", "breathing", "unconscious", "treat", "treatment", "manage", "management", "diagnosis", "malaria", "hiv", "diabetes", "asthma", "pneumonia", "diarrhoea", "insulin", "paracetamol", "amoxicillin", "resuscitation", "cpr", "meows", "reflex", "caesarean", "symptoms", "pain"]
};

// server/lib/guidelines.ts
var CARDS = guidelines_default.cards;
var SOURCES = guidelines_default.sources;
var SYN = guidelines_default.synonyms;
var STOP = new Set("a an and are as at be by can do does for from has have he her his how i if in is it its me my of on or our she should so that the their them then there they this to was we what when where which who why will with you your".split(" "));
var K = 4;
var MIN_SCORE = 4;
var stem = (t) => t.length > 3 && t.endsWith("s") && !t.endsWith("ss") && !t.endsWith("sis") ? t.slice(0, -1) : t;
var CLINICAL = new Set(guidelines_default.clinical_words.map(stem));
function tokens(text) {
  const out = [];
  for (const raw of text.toLowerCase().replace(/[^a-z0-9\-/]+/g, " ").split(/\s+/)) {
    for (const part of raw.split("/")) {
      const w = part.replace(/^-+|-+$/g, "");
      if (!w || STOP.has(w)) continue;
      for (const t of [w, ...SYN[w] || []]) out.push(stem(t));
    }
  }
  return out;
}
var DOCS = CARDS.map((c) => tokens(`${c.topic} ${c.text} ${c.keywords.join(" ")}`));
var AVG = DOCS.reduce((s, d) => s + d.length, 0) / DOCS.length;
var DF = /* @__PURE__ */ new Map();
for (const d of DOCS) for (const t of new Set(d)) DF.set(t, (DF.get(t) || 0) + 1);
function bm25(q, i) {
  const d = DOCS[i], n = CARDS.length;
  let s = 0;
  for (const t of new Set(q)) {
    const f2 = d.filter((x) => x === t).length;
    if (!f2) continue;
    const idf = Math.log(1 + (n - DF.get(t) + 0.5) / (DF.get(t) + 0.5));
    s += idf * (f2 * 2.2) / (f2 + 1.2 * (0.25 + 0.75 * d.length / AVG));
  }
  return s;
}
function retrieve(question2, k = K) {
  const q = tokens(question2);
  return CARDS.map((c, i) => ({ ...c, score: Math.round(bm25(q, i) * 1e3) / 1e3 })).filter((c) => c.score >= MIN_SCORE).sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, k);
}
function isClinical(question2) {
  if (/\b\d{2,3}\s*\/\s*\d{2,3}\b/.test(question2)) return true;
  return tokens(question2).some((t) => CLINICAL.has(t));
}
function link(c) {
  const s = SOURCES[c.source];
  return { title: s.title, issuer: s.issuer, page: c.page, url: s.url, card: c.id };
}
function policyLinks() {
  return guidelines_default.policy.map((id2) => ({ title: SOURCES[id2].title, issuer: SOURCES[id2].issuer, page: "", url: SOURCES[id2].url }));
}
function forPrompt(cards) {
  if (!cards.length) return "No approved source matched this question.";
  return cards.map((c) => `[${c.id}] ${SOURCES[c.source].title}, page ${c.page}. ${c.topic}: ${c.text}`).join("\n");
}
var NOT_FOUND = "I can't find this in the approved guidelines HatuaCare carries, so I won't guess. Check your hospital's protocol or the Ministry of Health guideline, and ask the doctor or clinical officer. If she has danger signs (fits, heavy bleeding, BP 160/110 or more, unconscious, hard breathing), call for help now.";
function notFound(model) {
  return {
    type: "answer",
    steps: [],
    answer: NOT_FOUND,
    do_now: "",
    check: "Your facility protocol and the clinician on duty.",
    confidence: "low",
    used: [],
    cites: [],
    sources: [],
    policy: policyLinks(),
    grounded: false,
    model
  };
}
function guard(out, given, clinical, model) {
  const ids = new Set(given.map((c) => c.id));
  const cites = [...new Set((out.cites || []).map(String))].filter((id2) => ids.has(id2));
  if (clinical && !cites.length) return notFound(model);
  const seen = /* @__PURE__ */ new Set();
  const sources = cites.map((id2) => link(given.find((c) => c.id === id2))).filter((l) => {
    const key2 = `${l.url}#${l.page}`;
    return seen.has(key2) ? false : (seen.add(key2), true);
  });
  return { ...out, cites, sources, policy: policyLinks(), grounded: cites.length > 0, model };
}

// server/lib/extract.ts
var NUM = String.raw`(\d{1,3}(?:[.,]\d{1,2})?)`;
var f = (x) => parseFloat(x.replace(",", "."));
var PATTERNS = [
  ["temp_c", new RegExp(String.raw`(?:temp(?:erature)?|joto)\D{0,15}?` + NUM, "i"), "float"],
  ["pulse_bpm", /(?:pulse|heart rate|\bhr\b|mapigo ya moyo|mapigo)\D{0,15}?(\d{2,3})/i, "int"],
  ["resp_rate", /(?:resp(?:iration|iratory)?(?: rate)?|\brr\b|breathing|kupumua)\D{0,15}?(\d{1,2})/i, "int"],
  ["spo2_pct", /(?:spo2|sp o2|sats?|saturation|oxygen|oksijeni)\D{0,15}?(\d{2,3})/i, "int"],
  ["pain_score", /(?:pain(?: score)?|maumivu)\D{0,12}?(\d{1,2})(?:\s*(?:\/|over|out of|kati ya)\s*10)?/i, "int"],
  ["blood_sugar_mmol", new RegExp(String.raw`(?:blood sugar|\brbs\b|glucose|sukari)\D{0,15}?` + NUM, "i"), "float"],
  ["weight_kg", new RegExp(String.raw`(?:weight|uzito)\D{0,12}?` + NUM, "i"), "float"],
  ["urine_ml", /(?:urine(?: output)?|mkojo)\D{0,15}?(\d{2,4})/i, "int"],
  ["fetal_heart_bpm", /(?:fetal heart|\bfhr\b|foetal heart|moyo wa mtoto)\D{0,15}?(\d{2,3})/i, "int"],
  ["cervix_cm", new RegExp(String.raw`(?:cervix|cervical|dilat\w*|njia ya uzazi)\D{0,20}?` + NUM + String.raw`\s*(?:cm|sentimita|centimet)`, "i"), "float"],
  ["contractions_per_10min", /(\d{1,2})\s*(?:contractions?|uchungu)/i, "int"]
];
var BP = /(?:bp|blood pressure|presha|pressure|shinikizo la damu)\D{0,15}?(\d{2,3})\s*(?:\/|over|juu ya|on)\s*(\d{2,3})/i;
var BED = /(?:bed|kitanda)\s*(?:number|no\.?|namba)?\s*([a-z]?\d{1,3}[a-z]?)/i;
var WARD = /(?:ward|wodi)\s+([a-z0-9]+(?: ward)?)/i;
var REF = /(?:ip|in-?patient|hospital|file|op)\s*(?:number|no\.?|namba)?\s*([a-z]{0,3}\d{3,})/i;
var EVENTS = [
  ["ready_for_discharge", /\b(?:ready for discharge|fit for discharge|cleared for discharge|awaiting (?:the )?bill|waiting for (?:the )?bill|tayari kuruhusiwa|anasubiri bili|amekwama kwa bili)\b/i],
  ["death", /\b(?:died|passed away|deceased|amefariki|amekufa)\b/i],
  ["discharge", /\b(?:discharged|discharge home|ameruhusiwa|amerudi nyumbani)\b/i],
  ["transfer", /\b(?:transferred|transfer(?:red)? to|referred to|amehamishwa|amepelekwa)\b/i],
  ["admission", /\b(?:admitted|new admission|admission|amelazwa)\b/i]
];
var CONFUSED = /\b(?:confused|drowsy|unresponsive|not alert|amechanganyikiwa|hajitambui)\b/i;
var ALERT = /\b(?:alert|conscious|oriented|anajitambua)\b/i;
var MEDS = /(?:given|gave|administered|amepewa|nimempa)\s+([a-z][a-z0-9 .\-]{2,40}?)(?=(?:,|\.|;| and | na |$))/gi;
function nowLocal() {
  return new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 16);
}
function wall(s) {
  const t = Date.parse(String(s).slice(0, 16).replace(" ", "T") + ":00Z");
  return isNaN(t) ? NaN : t;
}
function news2(e) {
  const p = [];
  if (e.resp_rate != null) {
    const r = e.resp_rate;
    p.push(r <= 8 ? 3 : r <= 11 ? 1 : r <= 20 ? 0 : r <= 24 ? 2 : 3);
  }
  if (e.spo2_pct != null) {
    const s = e.spo2_pct;
    p.push(s <= 91 ? 3 : s <= 93 ? 2 : s <= 95 ? 1 : 0);
  }
  if (e.temp_c != null) {
    const t = e.temp_c;
    p.push(t <= 35 ? 3 : t <= 36 ? 1 : t <= 38 ? 0 : t <= 39 ? 1 : 2);
  }
  if (e.bp_systolic != null) {
    const b = e.bp_systolic;
    p.push(b <= 90 ? 3 : b <= 100 ? 2 : b <= 110 ? 1 : b <= 219 ? 0 : 3);
  }
  if (e.pulse_bpm != null) {
    const q = e.pulse_bpm;
    p.push(q <= 40 ? 3 : q <= 50 ? 1 : q <= 90 ? 0 : q <= 110 ? 1 : q <= 130 ? 2 : 3);
  }
  if (e.alert != null) p.push(e.alert ? 0 : 3);
  return p.length < 3 ? null : p.reduce((a, b) => a + b, 0);
}
function flags(e) {
  const out = [];
  if (e.news_score != null) {
    if (e.news_score >= 7) out.push(`NEWS ${e.news_score}: emergency review`);
    else if (e.news_score >= 5) out.push(`NEWS ${e.news_score}: urgent review`);
  }
  if (e.bp_systolic && e.bp_diastolic && (e.bp_systolic >= 160 || e.bp_diastolic >= 110))
    out.push("Severe hypertension (check for pre-eclampsia if pregnant)");
  if (e.fetal_heart_bpm != null && !(e.fetal_heart_bpm >= 110 && e.fetal_heart_bpm <= 160))
    out.push(`Fetal heart ${e.fetal_heart_bpm} outside 110-160`);
  if (e.blood_sugar_mmol != null && e.blood_sugar_mmol < 4) out.push("Low blood sugar");
  if (e.spo2_pct != null && e.spo2_pct < 92) out.push("SpO2 below 92%");
  if (e.temp_c != null && !(e.temp_c >= 30 && e.temp_c <= 43)) out.push(`Check temperature ${e.temp_c} (misheard?)`);
  if (e.pulse_bpm != null && !(e.pulse_bpm >= 25 && e.pulse_bpm <= 220)) out.push(`Check pulse ${e.pulse_bpm} (misheard?)`);
  if (e.spo2_pct != null && e.spo2_pct > 100) out.push(`Check SpO2 ${e.spo2_pct} (misheard?)`);
  return out;
}
var NAME = /(?:\bpatient'?s?\s+name|\bname|\bjina(?:\s+lake|\s+la\s+mgonjwa)?)\s*(?:is\s+|ni\s+|:\s*)?([A-Za-z][A-Za-z'-]+(?:\s+[A-Za-z][A-Za-z'-]+){0,3})/i;
var NAME_STOP = new Set("bed kitanda ip in-patient inpatient hospital file op age umri bp presha pulse temp joto na and ward wodi id patient admitted amelazwa".split(" "));
var PID = /(?:patient\s*id|sha\s*(?:number|no\.?)|cr\s*(?:number|no\.?)|client\s*registry(?:\s*(?:number|no\.?))?)\s*(?:is\s+|ni\s+|:\s*)?([a-z0-9][a-z0-9-]{3,})/i;
function spokenName(text) {
  const m = text.match(NAME);
  if (!m) return "";
  const words = [];
  for (const w of m[1].split(/\s+/)) {
    if (NAME_STOP.has(w.toLowerCase())) break;
    words.push(w);
  }
  return words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
}
function withoutName(text) {
  const n = spokenName(text);
  if (!n) return text;
  return text.replace(new RegExp(n.split(" ").map((w) => w.replace(/[-']/g, "\\$&")).join("\\s+"), "i"), "[name]");
}
function extract(transcript, ward = "", now2 = nowLocal()) {
  const text = transcript.split(/\s+/).filter(Boolean).join(" ");
  const e = {
    transcript: text,
    recorded_at: now2,
    ward,
    bed: "",
    patient_ref: "",
    patient_name: "",
    patient_id: "",
    event: "observation",
    temp_c: null,
    bp_systolic: null,
    bp_diastolic: null,
    pulse_bpm: null,
    resp_rate: null,
    spo2_pct: null,
    pain_score: null,
    blood_sugar_mmol: null,
    weight_kg: null,
    urine_ml: null,
    fetal_heart_bpm: null,
    cervix_cm: null,
    contractions_per_10min: null,
    medications: [],
    alert: null,
    news_score: null,
    flags: [],
    notes: ""
  };
  const bp = text.match(BP);
  if (bp) {
    e.bp_systolic = parseInt(bp[1]);
    e.bp_diastolic = parseInt(bp[2]);
  }
  const rest = text.replace(new RegExp(BP.source, "gi"), " ");
  for (const [k, re, kind] of PATTERNS) {
    const m = rest.match(re);
    if (m) e[k] = kind === "int" ? Math.trunc(f(m[1])) : f(m[1]);
  }
  const bed = text.match(BED);
  if (bed) e.bed = bed[1].toUpperCase();
  if (!e.ward) {
    const w = text.match(WARD);
    if (w) e.ward = w[1].replace(/\b\w/g, (c) => c.toUpperCase());
  }
  const ref = text.match(REF);
  if (ref) e.patient_ref = ref[1].toUpperCase();
  e.patient_name = spokenName(text);
  const pid = text.match(PID);
  if (pid) e.patient_id = pid[1].toUpperCase();
  for (const [ev, re] of EVENTS) if (re.test(text)) {
    e.event = ev;
    break;
  }
  if (CONFUSED.test(text)) e.alert = false;
  else if (ALERT.test(text)) e.alert = true;
  e.medications = [...text.matchAll(MEDS)].map((m) => m[1].trim());
  e.news_score = news2(e);
  e.flags = flags(e);
  return e;
}
function rescore(e) {
  e.news_score = news2(e);
  e.flags = flags(e);
  return e;
}
function toRow(e) {
  return { ...e, medications: e.medications.join("; "), flags: e.flags.join("; ") };
}

// server/lib/advisor.ts
function config() {
  return {
    url: (process.env.ADVISOR_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
    key: process.env.ADVISOR_API_KEY || process.env.GROQ_API_KEY || "",
    model: process.env.ADVISOR_MODEL || "openai/gpt-oss-120b"
  };
}
function mode(messages, answerNow) {
  if (answerNow) return "answer";
  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");
  if (!lastAssistant) return "ask";
  try {
    return JSON.parse(lastAssistant.content).type === "questions" ? "answer" : "ask";
  } catch {
    return "ask";
  }
}
function parse(text) {
  const s = text.indexOf("{"), e = text.lastIndexOf("}");
  try {
    return JSON.parse(text.slice(s, e + 1));
  } catch {
    return { type: "answer", steps: [], answer: text.trim(), check: "", confidence: "low", used: [], cites: [] };
  }
}
function question(messages) {
  return messages.filter((x) => x.role === "user").slice(-4).map((x) => x.content).join("\n");
}
async function ask(messages, answerNow, wardContext2, call = callModel) {
  const c = config();
  if (!c.key && call === callModel) throw new Error("The Advisor isn't switched on yet: add GROQ_API_KEY in Vercel.");
  const m = mode(messages, answerNow);
  const q = question(messages);
  const cards = retrieve(q);
  const clinical = isClinical(q);
  if (m === "answer" && clinical && !cards.length) return notFound(c.model);
  const body = {
    model: c.model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: advisor_default.system },
      { role: "system", content: `Ward data right now (from the HatuaCare Google Sheet):
${wardContext2 || "Not available."}` },
      { role: "system", content: `APPROVED SOURCES (Kenyan Ministry of Health guidance and Kenyan law; cite by id):
${forPrompt(cards)}` },
      ...messages.slice(-12).map((m2) => m2.role === "user" ? { ...m2, content: withoutName(m2.content) } : m2),
      { role: "system", content: m === "ask" ? advisor_default.ask_mode : advisor_default.answer_mode }
    ]
  };
  const out = parse(await call(body));
  if (m === "ask" && out.type !== "questions") {
    out.type = "questions";
    out.questions = out.questions || [{ q: "Can you tell me a bit more: which ward, and what have you seen so far?", options: [] }];
  }
  if (m === "ask") return { ...out, model: c.model };
  const ans = out.type === "answer" ? out : { type: "answer", steps: [], answer: String(out.intro || ""), check: "", confidence: "low", used: [], cites: [] };
  return guard(ans, cards, clinical, c.model);
}
async function callModel(body) {
  const c = config();
  const r = await fetch(`${c.url}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  if (r.status === 429) throw new Error("The free Advisor is busy (rate limit). Try again in a minute.");
  if (!r.ok) throw new Error(`The Advisor couldn't answer (${r.status}).`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content || "";
}
function wardContext(cards, alerts, stock) {
  const lines = [];
  for (const c of cards) lines.push(`- ${c.label}: ${c.value}`);
  if (alerts.length) {
    lines.push("Alerts:");
    for (const a of alerts.slice(0, 8)) lines.push(`- [${a.level}] ${a.title}`);
  }
  if (stock.length) {
    lines.push("Stock (ward, item, in stock, used per day, days left, what to do):");
    for (const s of stock.slice(0, 30)) lines.push(`- ${s.Ward}, ${s.Item}, ${s["In stock"]}, ${s["Used per day"]}, ${s["Days left"]}, ${s["What to do"]}`);
  }
  return lines.join("\n");
}

// server/lib/alerts.ts
import { createHash } from "node:crypto";

// server/lib/reports.ts
function capacity(rows, now2) {
  const per = /* @__PURE__ */ new Map();
  for (const r of [...rows].sort((a, b) => String(a.recorded_at).localeCompare(String(b.recorded_at)))) {
    const ev = String(r.event);
    if (!["admission", "ready_for_discharge", "discharge", "transfer", "death"].includes(ev)) continue;
    const key2 = `${r.ward || ""}|${r.patient_ref || r.bed || ""}`;
    const p = per.get(key2) || {};
    if (!(ev in p)) p[ev] = r.recorded_at;
    p.bed = r.bed || r.patient_ref || "?";
    p.ward = r.ward || "";
    per.set(key2, p);
  }
  const stays = [], delays = [];
  const waiting = [];
  for (const p of per.values()) {
    const end = p.discharge || p.transfer || p.death;
    if (p.admission && end) stays.push((wall(end) - wall(String(p.admission))) / 864e5);
    if (p.ready_for_discharge) {
      const ready = wall(String(p.ready_for_discharge));
      if (end) delays.push(Math.max(0, (wall(end) - ready) / 36e5));
      else waiting.push({ ward: String(p.ward), bed: String(p.bed), waiting_hours: Math.round(Math.max(0, (wall(now2) - ready) / 36e5) * 10) / 10 });
    }
  }
  waiting.sort((a, b) => b.waiting_hours - a.waiting_hours);
  const avg = (xs) => xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length * 10) / 10 : null;
  return {
    avg_length_of_stay_days: avg(stays),
    discharges_measured: stays.length,
    avg_discharge_delay_hours: avg(delays),
    beds_blocked_now: waiting.length,
    bed_hours_lost_now: Math.round(waiting.reduce((t, w) => t + w.waiting_hours, 0) * 10) / 10,
    waiting
  };
}
function vitals(r) {
  const bits = [];
  if (r.bp_systolic) bits.push(`BP ${r.bp_systolic}/${r.bp_diastolic || "?"}`);
  for (const [k, lab, u] of [
    ["temp_c", "T", "\xB0C"],
    ["pulse_bpm", "P", ""],
    ["resp_rate", "RR", ""],
    ["spo2_pct", "SpO2", "%"],
    ["fetal_heart_bpm", "FHR", ""],
    ["cervix_cm", "Cx", "cm"]
  ]) {
    if (r[k] !== null && r[k] !== void 0 && r[k] !== "") bits.push(`${lab} ${r[k]}${u}`);
  }
  return bits.join(", ") || "no vitals recorded";
}
function handover(rows) {
  const latest = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const key2 = `${r.ward || ""}|${r.bed || r.patient_ref || "unknown"}`;
    const cur = latest.get(key2);
    if (!cur || String(r.recorded_at) >= String(cur.recorded_at)) latest.set(key2, r);
  }
  const cards = [];
  for (const r of latest.values()) {
    if (["discharge", "death", "transfer"].includes(String(r.event))) continue;
    cards.push({
      bed: String(r.bed || r.patient_ref || "?"),
      ward: String(r.ward || ""),
      name: String(r.patient_name || ""),
      patient_id: String(r.patient_id || ""),
      ip: String(r.patient_ref || ""),
      situation: String(r.flags || "") || "Stable on last check",
      background: String(r.notes || "") || String(r.transcript || "").slice(0, 160),
      assessment: vitals(r) + (r.news_score !== null && r.news_score !== void 0 && r.news_score !== "" ? `; NEWS ${r.news_score}` : ""),
      recommendation: r.flags ? "Review now" : "Continue care plan",
      last_check: String(r.recorded_at || "")
    });
  }
  cards.sort((a, b) => Number(a.situation === "Stable on last check") - Number(b.situation === "Stable on last check") || a.ward.localeCompare(b.ward) || a.bed.localeCompare(b.bed));
  return cards;
}

// server/lib/ctx.ts
import { AsyncLocalStorage } from "node:async_hooks";
var als = new AsyncLocalStorage();
var runWs = (ws, fn) => als.run(ws, fn);
var curWs = () => als.getStore() ?? null;

// server/lib/store.ts
var mem = /* @__PURE__ */ new Map();
var REDIS_URL = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
var REDIS_TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
var redis = () => Boolean(REDIS_URL() && REDIS_TOKEN());
async function cmd(args) {
  const r = await fetch(REDIS_URL(), { method: "POST", headers: { Authorization: `Bearer ${REDIS_TOKEN()}`, "Content-Type": "application/json" }, body: JSON.stringify(args) });
  const d = await r.json();
  if (d.error) throw new Error(d.error);
  return d.result;
}
async function getJSON(key2, fallback) {
  const raw = redis() ? await cmd(["GET", key2]) : mem.get(key2);
  return raw ? JSON.parse(raw) : fallback;
}
async function setJSON(key2, value) {
  if (redis()) {
    await cmd(["SET", key2, JSON.stringify(value)]);
    return;
  }
  mem.set(key2, JSON.stringify(value));
}
async function del(key2) {
  if (redis()) {
    await cmd(["DEL", key2]);
    return;
  }
  mem.delete(key2);
}
var queues = /* @__PURE__ */ new Map();
function oneAtATime(key2, fn) {
  const run = (queues.get(key2) || Promise.resolve()).then(fn, fn);
  const tail = run.catch(() => void 0);
  queues.set(key2, tail);
  tail.then(() => {
    if (queues.get(key2) === tail) queues.delete(key2);
  });
  return run;
}
async function incr(key2, ttlSeconds) {
  if (redis()) {
    const n = Number(await cmd(["INCR", key2]));
    if (n === 1) await cmd(["EXPIRE", key2, ttlSeconds]);
    return n;
  }
  return oneAtATime(key2, async () => {
    const n = await getJSON(key2, 0) + 1;
    await setJSON(key2, n);
    return n;
  });
}

// server/lib/sheet.ts
var KEEP = 3e3;
var NAME2 = {
  gloves: "Examination gloves",
  syringe_5ml: "Syringe 5 ml",
  giving_set: "Giving set",
  oxytocin: "Oxytocin 10 IU",
  delivery_pack: "Delivery pack",
  cannula: "IV cannula",
  saline_500: "Normal saline 500 ml",
  paracetamol: "Paracetamol 500 mg"
};
var OPENING = {
  Maternity: { gloves: 3e3, syringe_5ml: 300, giving_set: 70, oxytocin: 60, delivery_pack: 45, cannula: 70, saline_500: 60, paracetamol: 600 },
  "Female Medical": { gloves: 120, syringe_5ml: 350, giving_set: 70, cannula: 60, saline_500: 45, paracetamol: 900 }
};
var DAILY = {
  Maternity: { gloves: 10, syringe_5ml: 6, giving_set: 2, oxytocin: 3, delivery_pack: 2, cannula: 2, saline_500: 2, paracetamol: 12 },
  "Female Medical": { gloves: 18, syringe_5ml: 9, giving_set: 3, cannula: 2, saline_500: 2, paracetamol: 25 }
};
var stamp = (d) => new Date(d.getTime() + 3 * 36e5).toISOString().slice(0, 16).replace("T", " ");
function exampleSupplies() {
  const day0 = new Date(Date.now() - 14 * 864e5);
  day0.setUTCHours(4, 30, 0, 0);
  const at = (d, h = 0, m = 0) => new Date(day0.getTime() + d * 864e5 + h * 36e5 + m * 6e4);
  const row = (t, ward, id2, what, qty, said, exp = "") => ({ Time: stamp(t), Ward: ward, Item: NAME2[id2], "What happened": what, Qty: qty, "Expiry date": exp, "What was said": said });
  const out = [];
  for (const [w, st] of Object.entries(OPENING)) for (const [id2, q] of Object.entries(st)) out.push(row(at(0), w, id2, "Counted", q, `Tuna ${NAME2[id2].toLowerCase()} ${q}`));
  for (let d = 0; d < 14; d++) for (const [w, use] of Object.entries(DAILY)) Object.entries(use).forEach(([id2, q], j) => out.push(row(at(d, 6, j), w, id2, "Used", q, `Tumetumia ${NAME2[id2].toLowerCase()} ${q}`)));
  const soon = stamp(new Date(Date.now() + 16 * 864e5)).slice(0, 10);
  out.push(row(at(4, 5, 30), "Maternity", "oxytocin", "Received", 60, "Received 60 oxytocin", soon));
  out.push(row(at(6, 4, 30), "Female Medical", "paracetamol", "Received", 1e3, "Tumepokea paracetamol 1000", "2027-06-01"));
  out.push(row(at(8, 3), "Maternity", "oxytocin", "Expired", 8, "Oxytocin 8 zimeexpire"));
  out.push(row(at(9, 8), "Female Medical", "saline_500", "Wasted", 2, "2 bags of saline broken"));
  return out.sort((a, b) => String(a.Time).localeCompare(String(b.Time)));
}
var pre = () => {
  const w = curWs();
  return w ? `ws:${w.id}:` : "";
};
async function localRows(tab) {
  const rows = await getJSON(`${pre()}tab:${tab}`, []);
  const w = curWs();
  if (tab === "Supplies" && (!w || w.sample) && !await getJSON(`${pre()}seeded:Supplies`, false)) {
    const all = [...exampleSupplies(), ...rows];
    await setJSON(`${pre()}tab:${tab}`, all);
    await setJSON(`${pre()}seeded:Supplies`, true);
    return all;
  }
  return rows;
}
var env = (k) => {
  const w = curWs();
  if (w) return k === "HATUA_SHEET_WEBHOOK" ? w.webhook : k === "HATUA_SHEET_SECRET" ? w.secret : k === "HATUA_SHEET_URL" ? w.sheetUrl : "";
  return process.env[k] || "";
};
var linked = () => Boolean(env("HATUA_SHEET_WEBHOOK") && env("HATUA_SHEET_SECRET"));
async function readTab(tab) {
  if (!linked()) {
    const rows = await localRows(tab);
    return rows.map((r2, i) => ({ ...r2, _row: i + 2 }));
  }
  const url = `${env("HATUA_SHEET_WEBHOOK")}?${new URLSearchParams({ secret: env("HATUA_SHEET_SECRET"), tab })}`;
  const r = await fetch(url, { redirect: "follow" });
  const d = await r.json();
  if (!d.ok) throw new Error(d.error || `Couldn't read ${tab}`);
  return d.rows || [];
}
async function tabIds() {
  if (!linked()) return {};
  try {
    const url = `${env("HATUA_SHEET_WEBHOOK")}?${new URLSearchParams({ secret: env("HATUA_SHEET_SECRET"), tab: "_meta" })}`;
    const d = await (await fetch(url, { redirect: "follow" })).json();
    return Object.fromEntries((d.tabs || []).map((t) => [t.name, t.gid]));
  } catch {
    return {};
  }
}
async function post(body) {
  if (!linked()) throw new Error("The Google Sheet isn't linked yet (HATUA_SHEET_WEBHOOK).");
  const r = await fetch(env("HATUA_SHEET_WEBHOOK"), {
    method: "POST",
    redirect: "follow",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: env("HATUA_SHEET_SECRET"), ...body })
  });
  const d = await r.json();
  if (d.ok !== true) throw new Error(String(d.error || "The sheet refused the write"));
  return d;
}
async function append(tab, columns, rows) {
  if (!linked()) {
    const old = await localRows(tab);
    const add = rows.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? ""])));
    const all = [...old, ...add].slice(-KEEP);
    await setJSON(`${pre()}tab:${tab}`, all);
    return { ok: true, first: all.length - add.length + 2 };
  }
  return post({ tab, columns, rows: rows.map((r) => columns.map((c) => r[c] ?? "")) });
}
function sheetUrl() {
  if (curWs()) return env("HATUA_SHEET_URL");
  return env("HATUA_SHEET_URL") || "https://docs.google.com/spreadsheets/d/14GtRP6fJD1zoI8F5Q1l8C848re3KuyqFECK5wtj7Ou0/edit";
}

// server/lib/items.json
var items_default = [
  {
    item_id: "gloves",
    item: "Examination gloves",
    unit: "piece",
    aliases: "gloves|glove|glavu|mipira ya mikono",
    lead_time_days: "7",
    safety_days: "7",
    max_days: "60",
    unit_cost_ksh: "10",
    unit_weight_kg: "0.004",
    waste_stream: "infectious"
  },
  {
    item_id: "syringe_5ml",
    item: "Syringe 5 ml",
    unit: "piece",
    aliases: "syringe|syringes|sindano|bomba ya sindano",
    lead_time_days: "7",
    safety_days: "7",
    max_days: "60",
    unit_cost_ksh: "8",
    unit_weight_kg: "0.006",
    waste_stream: "sharps"
  },
  {
    item_id: "cannula",
    item: "IV cannula",
    unit: "piece",
    aliases: "cannula|cannulas|kanula|branula|venflon",
    lead_time_days: "7",
    safety_days: "7",
    max_days: "60",
    unit_cost_ksh: "40",
    unit_weight_kg: "0.005",
    waste_stream: "sharps"
  },
  {
    item_id: "giving_set",
    item: "IV giving set",
    unit: "piece",
    aliases: "giving set|giving sets|drip set|iv set|dripu set|seti ya dripu",
    lead_time_days: "7",
    safety_days: "7",
    max_days: "60",
    unit_cost_ksh: "45",
    unit_weight_kg: "0.025",
    waste_stream: "infectious"
  },
  {
    item_id: "saline_500",
    item: "Normal saline 500 ml",
    unit: "bag",
    aliases: "normal saline|saline|ns|maji ya chumvi",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "90",
    unit_weight_kg: "0.53",
    waste_stream: "pharmaceutical"
  },
  {
    item_id: "ringers_500",
    item: "Ringer's lactate 500 ml",
    unit: "bag",
    aliases: "ringers|ringer's|ringer lactate|hartmann",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "110",
    unit_weight_kg: "0.53",
    waste_stream: "pharmaceutical"
  },
  {
    item_id: "cotton_wool",
    item: "Cotton wool 500 g",
    unit: "roll",
    aliases: "cotton wool|cotton|pamba",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "250",
    unit_weight_kg: "0.5",
    waste_stream: "infectious"
  },
  {
    item_id: "gauze",
    item: "Gauze swab",
    unit: "piece",
    aliases: "gauze|gauze swab|swabs|shashi",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "5",
    unit_weight_kg: "0.002",
    waste_stream: "infectious"
  },
  {
    item_id: "paracetamol",
    item: "Paracetamol 500 mg",
    unit: "tablet",
    aliases: "paracetamol|panadol|panado",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "1",
    unit_weight_kg: "0.0006",
    waste_stream: "pharmaceutical"
  },
  {
    item_id: "oxytocin",
    item: "Oxytocin 10 IU",
    unit: "ampoule",
    aliases: "oxytocin|pitocin|syntocinon",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "60",
    unit_weight_kg: "0.004",
    waste_stream: "pharmaceutical"
  },
  {
    item_id: "ceftriaxone",
    item: "Ceftriaxone 1 g",
    unit: "vial",
    aliases: "ceftriaxone|rocephin|keftriaksoni",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "120",
    unit_weight_kg: "0.012",
    waste_stream: "pharmaceutical"
  },
  {
    item_id: "mag_sulphate",
    item: "Magnesium sulphate 50%",
    unit: "ampoule",
    aliases: "magnesium sulphate|magnesium|mag sulphate|mgso4",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "150",
    unit_weight_kg: "0.012",
    waste_stream: "pharmaceutical"
  },
  {
    item_id: "catheter",
    item: "Urinary catheter",
    unit: "piece",
    aliases: "catheter|catheters|katheta",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "80",
    unit_weight_kg: "0.02",
    waste_stream: "infectious"
  },
  {
    item_id: "mask",
    item: "Surgical mask",
    unit: "piece",
    aliases: "mask|masks|barakoa",
    lead_time_days: "7",
    safety_days: "7",
    max_days: "60",
    unit_cost_ksh: "10",
    unit_weight_kg: "0.003",
    waste_stream: "infectious"
  },
  {
    item_id: "delivery_pack",
    item: "Clean delivery kit",
    unit: "kit",
    aliases: "delivery kit|delivery pack|mama pack|mama kit",
    lead_time_days: "14",
    safety_days: "14",
    max_days: "60",
    unit_cost_ksh: "350",
    unit_weight_kg: "0.3",
    waste_stream: "infectious"
  }
];

// server/lib/supplies.ts
var KG_CO2E_PER_KG = 1.074;
var BURNED = /* @__PURE__ */ new Set(["infectious", "sharps", "pharmaceutical"]);
var SW = {
  moja: 1,
  mbili: 2,
  tatu: 3,
  nne: 4,
  tano: 5,
  sita: 6,
  saba: 7,
  nane: 8,
  tisa: 9,
  kumi: 10,
  ishirini: 20,
  thelathini: 30,
  arobaini: 40,
  hamsini: 50,
  mia: 100,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twenty: 20,
  fifty: 50,
  hundred: 100,
  "a box of": 100,
  "a dozen": 12
};
var CUES = [
  ["expire", /\b(?:expired|expiring today|zime?expire|zimepita tarehe|imepita tarehe|past expiry)\b/],
  ["waste", /\b(?:wasted|dropped|broken|broke|contaminated|discarded|thrown away|opened and not used|imeharibika|zimeharibika|imeanguka|zimeanguka|imevunjika|tumetupa)\b/],
  ["receive", /\b(?:received|receive|delivered|got from stores|from stores|supplied|tumepokea|nimepokea|imefika|zimefika|zimeletwa)\b/],
  ["count", /\b(?:left|remaining|remain|in stock|stock is|stock ni|we have|balance|zimebaki|imebaki|tuna)\b/],
  ["use", /\b(?:used|use|using|gave|given|administered|tumetumia|nimetumia|imetumika|zimetumika)\b/]
];
var MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
var esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var pad = (n) => String(n).padStart(2, "0");
function loadCatalogue(rows) {
  const src = rows && rows.length ? rows : items_default;
  return src.filter((r) => r.item_id || r.item).map((r) => {
    const lead = Number(r.lead_time_days || 7);
    const name = String(r.item);
    return {
      item_id: String(r.item_id || name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")),
      item: name,
      unit: String(r.unit || "piece"),
      aliases: [...String(r.aliases || "").split(/[|,]/).map((a) => a.trim().toLowerCase()).filter(Boolean), name.toLowerCase()],
      lead_time_days: lead,
      safety_days: Number(r.safety_days || lead),
      max_days: Number(r.max_days || 60),
      unit_cost_ksh: Number(r.unit_cost_ksh || 0),
      unit_weight_kg: Number(r.unit_weight_kg || 0),
      waste_stream: String(r.waste_stream || "general")
    };
  });
}
function qtyNear(clause, span) {
  let best = null, dist = 1e9;
  for (const m of clause.matchAll(/\b\d+(?:[.,]\d+)?\b/g)) {
    const s = m.index, e = s + m[0].length;
    if (/^\s*(?:mg|mcg|g|ml|iu|units?|%|cm|kg)\b/.test(clause.slice(e))) continue;
    if (/^(?:19|20)\d\d$/.test(m[0]) || /\d+[/-]\d+/.test(clause.slice(Math.max(0, s - 3), e + 3))) continue;
    const d = Math.min(Math.abs(s - span[1]), Math.abs(span[0] - e));
    if (d < dist) {
      best = parseFloat(m[0].replace(",", "."));
      dist = d;
    }
  }
  if (best === null) {
    for (const [w, n] of Object.entries(SW)) {
      const m = clause.match(new RegExp(`\\b${w}\\b`));
      if (m) {
        const d = Math.min(Math.abs(m.index - span[1]), Math.abs(span[0] - (m.index + m[0].length)));
        if (d < dist) {
          best = n;
          dist = d;
        }
      }
    }
  }
  return best;
}
function expiry(clause) {
  let m = clause.match(/(?:expir\w*|exp|tarehe ya mwisho)\D{0,12}(\d{4})[-/](\d{1,2})(?:[-/](\d{1,2}))?/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+(m[3] || 1))}`;
  m = clause.match(/(?:expir\w*|exp)\D{0,12}(\d{1,2})[-/](\d{4})/);
  if (m) return `${m[2]}-${pad(+m[1])}-01`;
  m = clause.match(/(?:expir\w*|exp)\w*\s+(?:in\s+)?([a-z]{3})[a-z]*\s+(\d{4})/);
  if (m && MONTHS.includes(m[1])) return `${m[2]}-${pad(MONTHS.indexOf(m[1]) + 1)}-01`;
  return "";
}
function extractSupplies(transcript, cat, ward = "", now2 = "") {
  const text = transcript.toLowerCase().split(/\s+/).filter(Boolean).join(" ");
  const clauses = text.split(/[.;\n]|,(?!\d)|\band\b|\bna\b(?= )/);
  const aliases = cat.flatMap((it) => it.aliases.map((a) => [a, it])).sort((a, b) => b[0].length - a[0].length);
  const out = [];
  let last = "use";
  for (let clause of clauses) {
    clause = (clause || "").trim();
    if (!clause) continue;
    const ev = CUES.find(([, re]) => re.test(clause))?.[0];
    if (ev) last = ev;
    let hit = null;
    for (const [a, it] of aliases) {
      const m = clause.match(new RegExp(`\\b${esc(a)}\\b`));
      if (m) {
        hit = [it, [m.index, m.index + m[0].length]];
        break;
      }
    }
    if (!hit) continue;
    const q = qtyNear(clause, hit[1]);
    if (q === null) continue;
    out.push({
      recorded_at: now2,
      ward,
      item_id: hit[0].item_id,
      item: hit[0].item,
      event: ev || last,
      qty: q,
      unit: hit[0].unit,
      batch_expiry: expiry(clause),
      transcript: transcript.trim()
    });
  }
  return out;
}
var dayOf = (s) => String(s).slice(0, 10);
var daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
function withIds(ledger, cat) {
  const byName = new Map(cat.map((c) => [c.item.toLowerCase(), c.item_id]));
  return ledger.map((r) => r.item_id ? r : { ...r, item_id: byName.get(String(r.item || "").trim().toLowerCase()) || "" });
}
function stockStatus(ledgerIn, cat, today, windowDays = 14) {
  const ledger = withIds(ledgerIn, cat);
  const byId = new Map(cat.map((c) => [c.item_id, c]));
  const groups = /* @__PURE__ */ new Map();
  for (const r of ledger) {
    if (!byId.has(String(r.item_id))) continue;
    const k = `${r.ward || "Unassigned"}\0${r.item_id}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const out = [];
  for (const k of [...groups.keys()].sort()) {
    const [ward, iid] = k.split("\0");
    const it = byId.get(iid);
    const rows = groups.get(k).sort((a, b) => String(a.recorded_at).localeCompare(String(b.recorded_at)));
    let onHand = 0;
    for (const r of rows) {
      const q = Number(r.qty || 0);
      if (r.event === "count") onHand = q;
      else if (r.event === "receive") onHand += q;
      else if (r.event === "use" || r.event === "expire" || r.event === "waste") onHand -= q;
    }
    onHand = Math.max(0, onHand);
    const since = new Date(Date.parse(today) - windowDays * 864e5).toISOString().slice(0, 10);
    const used = rows.filter((r) => r.event === "use" && dayOf(String(r.recorded_at)) > since).reduce((t, r) => t + Number(r.qty || 0), 0);
    const first = rows.map((r) => dayOf(String(r.recorded_at))).sort()[0];
    const days = Math.max(1, Math.min(windowDays, daysBetween(first, today) + 1));
    const daily = used / days;
    const cover = daily === 0 ? Infinity : onHand / daily;
    const target = daily * (it.lead_time_days + it.safety_days + 14);
    const order = daily ? Math.max(0, Math.ceil(target - onHand)) : 0;
    const excess = daily ? Math.max(0, onHand - daily * it.max_days) : 0;
    let action = "OK";
    if (onHand <= 0) action = "Stock-out: request now";
    else if (cover < it.lead_time_days + it.safety_days) action = `Order ${order} ${it.unit}s`;
    else if (daily && cover > it.max_days) action = "Overstocked: do not order";
    let atRisk = 0;
    for (const r of rows) {
      if (r.event === "receive" && r.batch_expiry) {
        const left = daysBetween(today, String(r.batch_expiry).slice(0, 10));
        if (left <= 90) atRisk += Math.max(0, Math.min(Number(r.qty || 0), onHand) - daily * Math.max(left, 0));
      }
    }
    out.push({
      ward,
      item_id: iid,
      item: it.item,
      unit: it.unit,
      on_hand: Math.round(onHand * 10) / 10,
      daily_use: Math.round(daily * 10) / 10,
      days_of_cover: cover === Infinity ? null : Math.round(cover * 10) / 10,
      action,
      suggested_order: action.startsWith("Order") || action.startsWith("Stock-out") ? order : 0,
      excess_units: Math.round(excess),
      excess_value_ksh: Math.round(excess * it.unit_cost_ksh),
      expiry_risk_units: Math.round(atRisk),
      expiry_risk_ksh: Math.round(atRisk * it.unit_cost_ksh)
    });
  }
  for (const s of out) {
    if (!(s.action.startsWith("Order") || s.action.startsWith("Stock-out"))) continue;
    for (const x of out) {
      if (x.item_id === s.item_id && x.ward !== s.ward && x.excess_units > 0) {
        const n = Math.min(x.excess_units, s.suggested_order || x.excess_units);
        s.transfer = `Take ${n} from ${x.ward} instead of buying`;
        x.transfer = `Send ${n} to ${s.ward}`;
      }
    }
  }
  return out;
}
function wasteSummary(ledgerIn, cat, sinceDay = "") {
  const ledger = withIds(ledgerIn, cat);
  const byId = new Map(cat.map((c) => [c.item_id, c]));
  let lost = 0, avoidable = 0;
  const units = {};
  const kg = { infectious: 0, sharps: 0, pharmaceutical: 0, general: 0 };
  for (const r of ledger) {
    const it = byId.get(String(r.item_id));
    if (!it || sinceDay && dayOf(String(r.recorded_at)) < sinceDay) continue;
    const q = Number(r.qty || 0);
    if (["use", "expire", "waste"].includes(String(r.event))) kg[it.waste_stream] = (kg[it.waste_stream] || 0) + q * it.unit_weight_kg;
    if (r.event === "expire" || r.event === "waste") {
      lost += q * it.unit_cost_ksh;
      units[it.item] = (units[it.item] || 0) + q;
      avoidable += q * it.unit_weight_kg;
    }
  }
  const burned = Object.entries(kg).filter(([k]) => BURNED.has(k)).reduce((t, [, v2]) => t + v2, 0);
  const r2 = (x) => Math.round(x * 100) / 100;
  return {
    lost_ksh: Math.round(lost),
    lost_units: units,
    waste_kg: Object.fromEntries(Object.entries(kg).map(([k, v2]) => [k, r2(v2)])),
    kg_co2e: r2(burned * KG_CO2E_PER_KG),
    avoidable_kg: r2(avoidable),
    avoidable_kg_co2e: r2(avoidable * KG_CO2E_PER_KG),
    factor_note: `${KG_CO2E_PER_KG} kg CO2e per kg incinerated (Rizan et al. 2021, high-temperature incineration)`
  };
}

// server/lib/alerts.ts
var READY_HOURS = 4;
var URGENT_HOURS = 12;
var WARNING_HOURS = 6;
var id = (...p) => createHash("sha1").update(p.map(String).join("|")).digest("hex").slice(0, 12);
async function build(notes, ledger, cat, now2 = nowLocal()) {
  const out = [];
  for (const w of capacity(notes, now2).waiting) {
    if (w.waiting_hours < READY_HOURS) continue;
    out.push({
      id: id("bed", w.ward, w.bed),
      level: w.waiting_hours >= URGENT_HOURS ? "urgent" : "action",
      kind: "Beds",
      title: `Free bed ${w.bed} in ${w.ward || "the ward"}: ready to go home ${Math.round(w.waiting_hours)} h ago`,
      who: "Ward in-charge, billing / records office",
      do: [
        "Finish the discharge summary and medicines to take home",
        "Clear the bill, or start the waiver or SHA claim if the family can't pay today",
        "Tell admissions the bed is free as soon as the patient leaves"
      ],
      why: "Marked 'Ready to go home' in Patients with no 'Discharged' row after it.",
      goto: { tab: "Patients", filters: { Bed: w.bed } }
    });
  }
  for (const r of notes) {
    if (!r.flags) continue;
    const t = wall(String(r.recorded_at));
    if (isNaN(t) || wall(now2) - t > WARNING_HOURS * 36e5) continue;
    out.push({
      id: id("warn", r.ward, r.bed, r.recorded_at),
      level: "urgent",
      kind: "Patients",
      title: `Review bed ${r.bed || "?"} in ${r.ward || "the ward"} now`,
      who: "Nurse in charge of the bed, doctor or clinical officer on call",
      do: [`Warning: ${r.flags}`, "Repeat the observations", "Call the doctor and write down what was done"],
      why: `Note approved at ${String(r.recorded_at).slice(11, 16)}.`,
      goto: { tab: "Patients", filters: { Bed: String(r.bed || "") } }
    });
  }
  for (const s of stockStatus(ledger, cat, now2.slice(0, 10))) {
    const where = { tab: "Stock", filters: { Ward: s.ward, Item: s.item } };
    if (s.action.startsWith("Stock-out")) {
      const steps = [Number(s.suggested_order) > 0 ? `Request ${s.suggested_order} ${s.unit}s from stores today` : "Request a fresh supply from stores today"];
      if (s.transfer) steps.unshift(s.transfer);
      out.push({
        id: id("out", s.ward, s.item_id),
        level: "urgent",
        kind: "Stock",
        title: `${s.item} is out in ${s.ward}`,
        who: "Ward in-charge, pharmacy / stores",
        do: steps,
        why: Number(s.daily_use) > 0 ? `Uses about ${s.daily_use} a day; the count has reached zero.` : "The count has reached zero.",
        goto: where
      });
    } else if (s.action.startsWith("Order")) {
      out.push({
        id: id("order", s.ward, s.item_id),
        level: "action",
        kind: "Stock",
        title: `Order ${s.suggested_order} ${s.item} for ${s.ward}`,
        who: "Ward in-charge",
        do: [`About ${s.days_of_cover} days left. Send the request now so it arrives in time`],
        why: "Fewer days left than twice the delivery time.",
        goto: where
      });
    }
    if (s.excess_value_ksh >= 1e3) {
      const steps = ["Don't order this item until the stock comes down"];
      if (s.transfer) steps.push(s.transfer);
      out.push({
        id: id("over", s.ward, s.item_id),
        level: "info",
        kind: "Stock",
        title: `Too much ${s.item} in ${s.ward}: KSh ${s.excess_value_ksh.toLocaleString("en-KE")} on the shelf`,
        who: "Ward in-charge, pharmacy",
        do: steps,
        why: "More than 60 days of stock at the current rate of use.",
        goto: where
      });
    }
    if (s.expiry_risk_units > 0) {
      out.push({
        id: id("exp", s.ward, s.item_id),
        level: "action",
        kind: "Stock",
        title: `${s.expiry_risk_units} ${s.item} may expire before use in ${s.ward}`,
        who: "Ward in-charge, pharmacy",
        do: ["Use the oldest batch first", "Offer the extra to a busier ward before it expires"],
        why: "A received batch expires sooner than the ward can use it.",
        goto: { tab: "Supplies", filters: { Ward: s.ward, Item: s.item } }
      });
    }
  }
  const done = await getJSON(stateKey("alerts-done"), {});
  const order = { urgent: 0, action: 1, info: 2 };
  return out.filter((a) => !(a.id in done)).sort((a, b) => order[a.level] - order[b.level]);
}
var stateKey = (name) => {
  const w = curWs();
  return w ? `ws:${w.id}:${name}` : name;
};
var KEEP_STATE = 500;
var newest = (o) => Object.fromEntries(Object.entries(o).slice(-KEEP_STATE));
async function markDone(alertId, by) {
  if (!/^[\w-]{1,64}$/.test(alertId)) return;
  const done = await getJSON(stateKey("alerts-done"), {});
  done[alertId] = { by, at: nowLocal() };
  await setJSON(stateKey("alerts-done"), newest(done));
}
async function notifyTeam(alerts) {
  const sent = await getJSON(stateKey("alerts-sent"), {});
  const fresh = alerts.filter((a) => a.level === "urgent" && !(a.id in sent));
  if (!fresh.length) return { notified: 0 };
  if (!linked()) return { notified: 0, pending: fresh.length };
  const cols = ["Time", "Level", "Alert", "Who", "What to do", "Why"];
  try {
    await append("Alerts", cols, fresh.map((a) => ({
      Time: nowLocal().replace("T", " "),
      Level: a.level,
      Alert: a.title,
      Who: a.who,
      "What to do": a.do.join(" / "),
      Why: a.why
    })));
    for (const a of fresh) sent[a.id] = nowLocal();
    await setJSON(stateKey("alerts-sent"), newest(sent));
    return { notified: fresh.length };
  } catch {
    return { notified: 0, pending: fresh.length };
  }
}

// server/lib/auth.ts
import { createHmac, randomBytes as randomBytes2, randomInt, timingSafeEqual } from "node:crypto";

// server/lib/env.ts
var siteUrl = () => process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://hatuacare.vercel.app");

// server/lib/mailer.ts
var sender = () => process.env.MAIL_FROM || process.env.HATUA_ADMIN_EMAIL || "";
var senderName = () => process.env.MAIL_FROM_NAME || "HatuaCare";
var mailReady = () => Boolean(process.env.BREVO_API_KEY || process.env.RESEND_API_KEY);
async function sendMail(m) {
  if (process.env.BREVO_API_KEY && !sender()) console.error("[HatuaCare] Brevo needs MAIL_FROM (or HATUA_ADMIN_EMAIL) as the sender address.");
  else if (process.env.BREVO_API_KEY) {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: sender(), name: senderName() },
        to: [{ email: m.to, name: m.toName || void 0 }],
        subject: m.subject,
        htmlContent: m.html,
        textContent: m.text
      })
    });
    if (r.ok) return "brevo";
    console.error("[HatuaCare] Brevo:", r.status, await r.text());
  }
  if (process.env.RESEND_API_KEY) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: `${senderName()} <${process.env.MAIL_FROM || "onboarding@resend.dev"}>`,
        to: [m.to],
        subject: m.subject,
        html: m.html,
        text: m.text
      })
    });
    if (r.ok) return "resend";
    console.error("[HatuaCare] Resend:", r.status, await r.text());
  }
  return "";
}
var esc2 = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
var card = (inner) => `<div style="font-family:Arial,sans-serif;max-width:440px;margin:auto;padding:24px;border:1px solid #E0E7FF;border-radius:14px">
   <div style="font-weight:bold;color:#3730A3;font-size:18px;margin-bottom:12px">HatuaCare</div>${inner}</div>`;
function codeMail(to, name, code) {
  const hi = name ? `Hi ${esc2(name)},` : "Hi,";
  return {
    to,
    toName: name,
    subject: `${code} is your HatuaCare code`,
    text: `${hi.replace(/&\w+;/g, "")}

Your HatuaCare sign-in code is ${code}. It works once and expires in 60 seconds. Don't share it.`,
    html: card(`<p>${hi}</p><p>Your sign-in code:</p>
      <div style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#3730A3;background:#EEF2FF;padding:14px;text-align:center;border-radius:10px">${code}</div>
      <p style="color:#6B7280;font-size:13px">It works once and expires in 60 seconds. Don't share it with anyone.</p>`)
  };
}
function adminMail(admin2, who, yes, no) {
  const label = `${esc2(who.name || who.email)}${who.role ? ` (${esc2(who.role)})` : ""}`;
  return {
    to: admin2,
    subject: `Unblock ${who.name || who.email} on HatuaCare?`,
    text: `${who.name || who.email} <${who.email}> typed three wrong codes at ${who.at}. Sign-in is paused for 15 minutes.

Let them back in now: ${yes}
Keep them out (and sign them out everywhere): ${no}`,
    html: card(`<p><b>${label}</b> typed three wrong sign-in codes at ${esc2(who.at)}. Sign-in is paused for 15 minutes.</p>
      <p style="color:#6B7280;font-size:13px">${esc2(who.email)}</p><p>Let them back in now? If this wasn't them, choose No: it keeps them out and signs them out on every phone.</p>
      <a href="${yes}" style="display:inline-block;background:#3730A3;color:#fff;padding:10px 22px;border-radius:8px;text-decoration:none;margin-right:8px">Yes, unblock</a>
      <a href="${no}" style="display:inline-block;background:#fff;color:#B91C1C;border:1px solid #FCA5A5;padding:10px 22px;border-radius:8px;text-decoration:none">No, keep blocked</a>`)
  };
}

// server/lib/workspace.ts
import { randomBytes } from "node:crypto";
var ROLES = ["Nurse", "Nurse in-charge", "Pharmacist / store", "Facility admin"];
var LEVELS = ["Level 2 dispensary", "Level 3 health centre", "Level 4 sub-county hospital", "Level 5 county referral", "Level 6 national referral", "Private clinic or hospital"];
var COUNTIES = ["Baringo", "Bomet", "Bungoma", "Busia", "Elgeyo-Marakwet", "Embu", "Garissa", "Homa Bay", "Isiolo", "Kajiado", "Kakamega", "Kericho", "Kiambu", "Kilifi", "Kirinyaga", "Kisii", "Kisumu", "Kitui", "Kwale", "Laikipia", "Lamu", "Machakos", "Makueni", "Mandera", "Marsabit", "Meru", "Migori", "Mombasa", "Murang'a", "Nairobi", "Nakuru", "Nandi", "Narok", "Nyamira", "Nyandarua", "Nyeri", "Samburu", "Siaya", "Taita-Taveta", "Tana River", "Tharaka-Nithi", "Trans Nzoia", "Turkana", "Uasin Gishu", "Vihiga", "Wajir", "West Pokot"];
var NEEDED_TABS = ["Patients", "Supplies", "Items"];
var em = (e) => String(e || "").trim().toLowerCase();
var clean = (s, n = 80) => String(s ?? "").replace(/[<>]/g, "").trim().slice(0, n);
var getReg = (email) => getJSON(`reg:${em(email)}`, null);
async function wsForEmail(email) {
  const id2 = await getJSON(`uws:${em(email)}`, null);
  return id2 ? getJSON(`ws:${id2}`, null) : null;
}
var saveWs = (ws) => setJSON(`ws:${ws.id}`, ws);
async function register(b) {
  const email = em(String(b.email));
  const name = clean(b.name, 60), facility = clean(b.facility, 80);
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, message: "Type a valid email address." };
  if (name.length < 2) return { ok: false, message: "Type your name." };
  if (facility.length < 2) return { ok: false, message: "Type the name of your hospital or clinic." };
  const role = ROLES.includes(String(b.role)) ? String(b.role) : "Nurse in-charge";
  const county = COUNTIES.includes(String(b.county)) ? String(b.county) : "";
  const level = LEVELS.includes(String(b.level)) ? String(b.level) : "";
  const id2 = randomBytes(6).toString("hex");
  const ws = {
    id: id2,
    owner: email,
    facility,
    county,
    level,
    wards: [],
    webhook: "",
    secret: "",
    sheetUrl: "",
    sample: false,
    steps: { facility: true, wards: false, sheet: false, team: false, note: false }
  };
  await saveWs(ws);
  await setJSON(`uws:${email}`, id2);
  await setJSON(`reg:${email}`, { name, role, ws: id2 });
  return { ok: true };
}
async function addStaff(ws, people, isTaken) {
  const added = [];
  for (const p of people.slice(0, 30)) {
    const email = em(String(p.email));
    if (!/^\S+@\S+\.\S+$/.test(email) || email === ws.owner) continue;
    if (await getReg(email)) continue;
    if (await getJSON(`uws:${email}`, null)) continue;
    if (await isTaken(email)) continue;
    await setJSON(`reg:${email}`, { name: clean(p.name, 60) || email.split("@")[0], role: ROLES.includes(String(p.role)) ? String(p.role) : "Nurse", ws: ws.id, invited: true });
    await setJSON(`uws:${email}`, ws.id);
    const list = await getJSON(`staff:${ws.id}`, []);
    await setJSON(`staff:${ws.id}`, [...list, email]);
    added.push(email);
  }
  return added;
}
async function acceptInvite(email) {
  const reg = await getReg(email);
  if (reg?.invited) await setJSON(`reg:${em(email)}`, { ...reg, invited: false });
}
async function dropInvite(email) {
  email = em(email);
  const reg = await getReg(email);
  if (!reg?.invited) return;
  const list = await getJSON(`staff:${reg.ws}`, []);
  await setJSON(`staff:${reg.ws}`, list.filter((e) => e !== email));
  await del(`reg:${email}`);
  await del(`uws:${email}`);
}
async function staffOf(ws) {
  const list = await getJSON(`staff:${ws.id}`, []);
  return Promise.all(list.map(async (e) => ({ email: e, ...await getReg(e) })));
}
function cleanWards(input) {
  const seen = /* @__PURE__ */ new Set();
  return (Array.isArray(input) ? input : []).map((w) => ({ name: clean(w?.name, 40), beds: Math.max(0, Math.min(500, Number(w?.beds) || 0)) })).filter((w) => w.name && !seen.has(w.name.toLowerCase()) && seen.add(w.name.toLowerCase())).slice(0, 30);
}
var validSheetLink = (u) => /^https:\/\/script\.google\.com\/(a\/macros\/[A-Za-z0-9.-]+\/)?macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(u.trim());
var validSheetUrl = (u) => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]+/.test(u.trim());
async function testSheet(link2, secret) {
  link2 = link2.trim();
  secret = secret.trim();
  if (!validSheetLink(link2)) return { ok: false, message: "That doesn't look like a web app link. It starts with https://script.google.com/macros/s/ and ends with /exec." };
  if (secret.length < 12) return { ok: false, message: "Paste the secret from Script properties (HATUA_SECRET). It is a long text." };
  try {
    const r = await fetch(`${link2}?${new URLSearchParams({ secret, tab: "_meta" })}`, { redirect: "follow", signal: AbortSignal.timeout(15e3) });
    const text = await r.text();
    let d;
    try {
      d = JSON.parse(text);
    } catch {
      return { ok: false, message: "Google answered with a page, not data. In Deploy, set Who has access to Anyone, then use the new link." };
    }
    if (d.error === "bad secret") return { ok: false, message: "The link works, but the secret is wrong. Copy HATUA_SECRET again from Script properties." };
    if (!d.ok) return { ok: false, message: d.error || "The script didn't answer." };
    const tabs = (d.tabs || []).map((t) => t.name);
    const missing2 = NEEDED_TABS.filter((t) => !tabs.includes(t));
    if (missing2.length) return { ok: false, tabs, message: `Connected, but the sheet has no ${missing2.join(", ")} tab. Use the HatuaCare starter sheet so the tabs are there.` };
    return { ok: true, tabs };
  } catch {
    return { ok: false, message: "Couldn't reach Google. Check the link and try again." };
  }
}
async function clearLocal(ws) {
  for (const t of ["Patients", "Supplies", "Items", "Alerts"]) await del(`ws:${ws.id}:tab:${t}`);
  await del(`ws:${ws.id}:seeded:Supplies`);
}
var publicWs = (ws) => ({
  facility: ws.facility,
  county: ws.county,
  level: ws.level,
  wards: ws.wards,
  sheet_connected: Boolean(ws.webhook && ws.secret),
  sheet_url: ws.sheetUrl,
  sample: ws.sample,
  steps: ws.steps,
  owner: ws.owner
});

// server/lib/auth.ts
var CODE_TTL = 60;
var MAX_TRIES = 3;
var RESEND_GAP = 20;
var LOCK_MINUTES = 15;
var ADMIN_NOTICE_GAP = 3600;
var SESSION_TTL = 12 * 3600;
var randomKey = "";
var key = () => {
  const k = process.env.HATUA_SESSION_KEY || process.env.HATUA_SHEET_SECRET;
  if (k) return k;
  if (!randomKey) {
    randomKey = randomBytes2(32).toString("hex");
    console.warn("[HatuaCare] HATUA_SESSION_KEY isn't set. Using a random key: set it so sign-ins survive a restart.");
  }
  return randomKey;
};
var admin = () => normEmail(process.env.HATUA_ADMIN_EMAIL || "");
var hmac = (s) => createHmac("sha256", key()).update(s).digest("hex");
var now = () => Date.now() / 1e3;
var DEMO_EMAIL = (process.env.HATUA_DEMO_EMAIL || "strangers@gmail.com").trim().toLowerCase();
var DEMO_CODE = "000000";
var isDemo = (e) => String(e || "").trim().toLowerCase() === DEMO_EMAIL;
async function ensureDemo() {
  if (await getReg(DEMO_EMAIL)) return;
  const r = await register({ email: DEMO_EMAIL, name: "Demo nurse", role: "Nurse in-charge", facility: "Demo Hospital (example data)", county: "Machakos", level: "Level 5 county referral" });
  if (!r.ok) return;
  const ws = await wsForEmail(DEMO_EMAIL);
  if (!ws) return;
  ws.wards = [{ name: "Maternity", beds: 20 }, { name: "Female Medical", beds: 24 }, { name: "Paediatrics", beds: 20 }];
  ws.sample = true;
  ws.steps = { facility: true, wards: true, sheet: true, team: true, note: false };
  await saveWs(ws);
}
function normEmail(e) {
  return String(e || "").trim().toLowerCase();
}
function normPhone(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (d.startsWith("0") && d.length === 10) d = "254" + d.slice(1);
  if (d.length === 9 && "71".includes(d[0])) d = "254" + d;
  return d ? "+" + d : "";
}
function envUsers() {
  return [admin(), ...(process.env.HATUA_ALLOWED_EMAILS || "").split(",")].map(normEmail).filter((e) => e.includes("@"));
}
var isEnvUser = (email) => envUsers().includes(normEmail(email));
function alwaysAllowed() {
  return [...envUsers(), normEmail(process.env.HATUA_DEMO_EMAIL || "")].filter((e) => e.includes("@"));
}
async function findUser(email) {
  email = normEmail(email);
  if (!email.includes("@")) return null;
  if (isDemo(email)) {
    await ensureDemo();
    return { Name: "Demo nurse", Email: email, Role: "Nurse in-charge", Status: "Active", "Code by": "Email", _builtin: true };
  }
  if (linked()) {
    const users = await readTab("Users");
    const row = users.find((u) => normEmail(String(u.Email || "")) === email);
    if (row) return await getJSON(`status:${email}`, "") === "Blocked" ? { ...row, Status: "Blocked" } : row;
  }
  if (alwaysAllowed().includes(email)) {
    return {
      Name: email === admin() ? "Admin" : email.split("@")[0],
      Email: email,
      Role: email === admin() ? "Admin" : "Nurse",
      Status: await getJSON(`status:${email}`, "Active"),
      "Code by": "Email",
      _builtin: true
    };
  }
  const reg = await getReg(email);
  if (reg) return { Name: reg.name, Email: email, Role: reg.role, Status: await getJSON(`status:${email}`, "Active"), "Code by": "Email", _builtin: true };
  return null;
}
var isBlocked = (u) => String(u.Status || "").toLowerCase() === "blocked";
async function pausedFor(email) {
  const until = await getJSON(`lock:${email}`, 0);
  return Math.max(0, Math.ceil(until - now()));
}
var pausedMsg = (secs) => {
  const m = Math.max(1, Math.ceil(secs / 60));
  return {
    ok: false,
    reason: "blocked",
    tries_left: 0,
    wait: secs,
    message: `Three wrong codes, so sign-in is paused for ${m} more minute${m === 1 ? "" : "s"}. The admin has been told and can let you in sooner.`
  };
};
var BLOCKED = { ok: false, reason: "blocked", message: "You're blocked. The admin has been asked to let you back in." };
async function sendSms(phone, text) {
  const user = process.env.AT_USERNAME, apiKey = process.env.AT_API_KEY;
  if (!user || !apiKey) return false;
  const host = user === "sandbox" ? "api.sandbox.africastalking.com" : "api.africastalking.com";
  const body = new URLSearchParams({ username: user, to: phone, message: text });
  if (process.env.AT_SENDER_ID) body.set("from", process.env.AT_SENDER_ID);
  try {
    const r = await fetch(`https://${host}/version1/messaging`, { method: "POST", body, headers: { apiKey, Accept: "application/json" } });
    return r.ok;
  } catch {
    return false;
  }
}
function mask(u, via) {
  if (via === "SMS") {
    const p = normPhone(String(u.Phone));
    return `${p.slice(0, 4)} *** ${p.slice(-3)}`;
  }
  const e = String(u.Email || "");
  if (via === "email" && e.includes("@")) return e;
  return "";
}
async function requestCode(emailIn) {
  const key2 = normEmail(emailIn);
  const u = await findUser(key2);
  if (!u) return { ok: false, reason: "unknown", message: "There's no account for this email yet. Choose Create account, or ask your in-charge to invite you." };
  if (isBlocked(u)) return BLOCKED;
  if (isDemo(key2)) return { ok: true, expires_in: CODE_TTL, via: "device", to: "", tries_left: MAX_TRIES, dev_code: DEMO_CODE, demo: true };
  const paused = await pausedFor(key2);
  if (paused) return pausedMsg(paused);
  const prev = await getJSON(`code:${key2}`, null);
  if (prev && now() - prev.sent_at < RESEND_GAP)
    return { ok: false, reason: "wait", wait: Math.ceil(RESEND_GAP - (now() - prev.sent_at)), message: "A code was just sent. Wait a few seconds." };
  const code = String(randomInt(0, 1e6)).padStart(6, "0");
  await setJSON(`code:${key2}`, { hash: hmac(`${key2}:${code}`), expires: now() + CODE_TTL, sent_at: now() });
  const text = `HatuaCare sign-in code: ${code}. It works once and expires in 60 seconds. Don't share it.`;
  let via = "";
  if (String(u["Code by"] || "").toLowerCase() === "sms" && u.Phone && await sendSms(normPhone(String(u.Phone)), text)) via = "SMS";
  else if (u.Email) {
    if (mailReady() && await sendMail(codeMail(String(u.Email), String(u.Name || ""), code))) via = "email";
    else if (linked()) {
      try {
        await post({ action: "send_code", email: u.Email, name: u.Name || "", code });
        via = "email";
      } catch {
      }
    }
  }
  const tries = await getJSON(`tries:${key2}`, 0);
  const out = { ok: true, expires_in: CODE_TTL, via: via || "device", to: mask(u, via), tries_left: MAX_TRIES - tries };
  if (!via || process.env.HATUA_DEV_CODES === "1") {
    console.log(`[HatuaCare] code for ${key2}: ${code}`);
    if (process.env.HATUA_DEV_CODES === "1") out.dev_code = code;
  }
  return out;
}
async function verify(emailIn, codeIn) {
  const key2 = normEmail(emailIn);
  const u = await findUser(key2);
  if (!u) return { ok: false, reason: "unknown", message: "This email isn't on the staff list." };
  if (isBlocked(u)) return BLOCKED;
  if (isDemo(key2)) {
    if (String(codeIn).replace(/\D/g, "") === DEMO_CODE) return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") };
    return { ok: false, reason: "wrong", tries_left: MAX_TRIES, message: "That code is wrong. For the demo, the code is 000000." };
  }
  const paused = await pausedFor(key2);
  if (paused) return pausedMsg(paused);
  const t = await incr(`tries:${key2}`, LOCK_MINUTES * 60);
  if (t > MAX_TRIES) return pausedMsg(LOCK_MINUTES * 60);
  const p = await getJSON(`code:${key2}`, null);
  if (!p || now() > p.expires) {
    await del(`code:${key2}`);
    return { ok: false, reason: "expired", message: "That code has expired. Ask for a new one.", tries_left: MAX_TRIES - t };
  }
  const given = hmac(`${key2}:${String(codeIn).replace(/\D/g, "")}`);
  if (timingSafeEqual(Buffer.from(given), Buffer.from(p.hash))) {
    await del(`code:${key2}`);
    await del(`tries:${key2}`);
    await acceptInvite(key2);
    return { ok: true, session: makeSession(u), name: String(u.Name || ""), role: String(u.Role || "") };
  }
  const left = MAX_TRIES - t;
  if (left > 0) return { ok: false, reason: "wrong", tries_left: left, message: `That code is wrong. ${left} ${left === 1 ? "try" : "tries"} left.` };
  await del(`code:${key2}`);
  await del(`tries:${key2}`);
  await pause(u);
  return pausedMsg(LOCK_MINUTES * 60);
}
async function pause(u) {
  const email = normEmail(String(u.Email));
  await setJSON(`lock:${email}`, now() + LOCK_MINUTES * 60);
  const to = admin();
  if (!to || now() - await getJSON(`notice:${email}`, 0) < ADMIN_NOTICE_GAP) return;
  await setJSON(`notice:${email}`, now());
  const token = randomBytes2(18).toString("base64url");
  await setJSON(`demo-token:${token}`, email);
  const at = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 16).replace("T", " ");
  const decideUrl = `${siteUrl()}/api/auth/decide`;
  if (mailReady()) {
    try {
      const link2 = (c) => `${decideUrl}?choice=${c}&token=${encodeURIComponent(token)}`;
      if (await sendMail(adminMail(to, { email, name: String(u.Name || ""), role: String(u.Role || ""), at }, link2("yes"), link2("no")))) return;
    } catch (e) {
      console.error("[HatuaCare] couldn't email the admin:", e);
    }
  }
  if (!linked()) return;
  try {
    await post({
      action: "ask_admin",
      admin: to,
      email,
      phone: u.Phone || "",
      name: u.Name || "",
      role: u.Role || "",
      token,
      decide_url: decideUrl,
      at,
      lock_only: true
    });
  } catch (e) {
    console.error("[HatuaCare] couldn't ask the admin:", e);
  }
}
async function demoDecide(token, choice) {
  const phone = await getJSON(`demo-token:${token}`, null);
  if (!phone) return null;
  await del(`demo-token:${token}`);
  if (choice === "yes") {
    await setJSON(`status:${phone}`, "Active");
    await del(`lock:${phone}`);
    await del(`tries:${phone}`);
  } else await setJSON(`status:${phone}`, "Blocked");
  return phone;
}
async function status(email) {
  const u = await findUser(email);
  if (!u) return "Unknown";
  if (isBlocked(u) || await pausedFor(normEmail(email))) return "Blocked";
  return String(u.Status || "Active");
}
async function revoked(email) {
  return await getJSON(`status:${normEmail(email)}`, "Active") === "Blocked";
}
function makeSession(u) {
  const body = `${normEmail(String(u.Email || ""))}|${u.Name || ""}|${u.Role || ""}|${Math.floor(now()) + SESSION_TTL}`;
  return `${body}|${hmac(body).slice(0, 32)}`;
}
function readSession(token) {
  if (!token) return null;
  const parts = decodeURIComponent(token).split("|");
  if (parts.length !== 5) return null;
  const [email, name, role, exp, sig] = parts;
  const good = hmac(`${email}|${name}|${role}|${exp}`).slice(0, 32);
  if (sig.length !== good.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(good)) || now() > Number(exp)) return null;
  return { email, name, role };
}
async function knownEmail(email) {
  return Boolean(await findUser(email));
}
async function onlyInvited(email) {
  email = normEmail(email);
  const reg = await getReg(email);
  if (!reg?.invited || isDemo(email) || isEnvUser(email)) return false;
  if (linked() && (await readTab("Users")).some((u) => normEmail(String(u.Email || "")) === email)) return false;
  return true;
}

// server/lib/schema.ts
var PATIENT_COLS = [
  "Time",
  "Ward",
  "Bed",
  "IP No.",
  "Patient name",
  "Patient ID",
  "What happened",
  "BP",
  "Pulse",
  "Temp \xB0C",
  "SpO2 %",
  "Other readings",
  "Warning",
  "Medicine given",
  "Note",
  "Approved by"
];
var SUPPLY_COLS = ["Time", "Ward", "Item", "What happened", "Qty", "Expiry date", "What was said"];
var ITEM_COLS = ["Item", "Unit", "Price (KSh)", "Days to deliver", "Weight per unit (kg)", "Waste type", "Other names"];
var PATIENT_EVENT = {
  observation: "Check",
  admission: "Admitted",
  ready_for_discharge: "Ready to go home",
  discharge: "Discharged",
  transfer: "Transferred",
  death: "Died"
};
var SUPPLY_EVENT = { use: "Used", receive: "Received", count: "Counted", expire: "Expired", waste: "Wasted" };
var PE = Object.fromEntries(Object.entries(PATIENT_EVENT).map(([k, v2]) => [v2.toLowerCase(), k]));
var SE = Object.fromEntries(Object.entries(SUPPLY_EVENT).map(([k, v2]) => [v2.toLowerCase(), k]));
var OTHER = [
  ["resp_rate", "RR", ""],
  ["pain_score", "Pain", "/10"],
  ["blood_sugar_mmol", "Sugar", " mmol/L"],
  ["urine_ml", "Urine", " ml"],
  ["fetal_heart_bpm", "FHR", ""],
  ["cervix_cm", "Cervix", " cm"],
  ["contractions_per_10min", "Contractions", "/10min"],
  ["weight_kg", "Weight", " kg"],
  ["news_score", "NEWS", ""]
];
var v = (x) => x === null || x === void 0 ? "" : x;
var num = (x) => {
  const n = parseFloat(String(x ?? "").replace(/,/g, ""));
  return isNaN(n) ? null : n;
};
function patientToSheet(r) {
  const bp = r.bp_systolic != null && r.bp_systolic !== "" ? `${r.bp_systolic}/${r.bp_diastolic || "?"}` : "";
  const other = OTHER.filter(([k]) => r[k] != null && r[k] !== "").map(([k, lab, u]) => `${lab} ${r[k]}${u}`).join(" \xB7 ");
  return {
    Time: String(r.recorded_at || "").replace("T", " "),
    Ward: v(r.ward),
    Bed: v(r.bed),
    "IP No.": v(r.patient_ref),
    "Patient name": v(r.patient_name),
    "Patient ID": v(r.patient_id),
    "What happened": PATIENT_EVENT[String(r.event || "observation")] || r.event,
    BP: bp,
    Pulse: v(r.pulse_bpm),
    "Temp \xB0C": v(r.temp_c),
    "SpO2 %": v(r.spo2_pct),
    "Other readings": other,
    Warning: v(r.flags),
    "Medicine given": v(r.medications),
    Note: v(r.notes) || v(r.transcript),
    "Approved by": v(r.approved_by_role)
  };
}
function supplyToSheet(r) {
  return {
    Time: String(r.recorded_at || "").replace("T", " "),
    Ward: v(r.ward),
    Item: v(r.item),
    "What happened": SUPPLY_EVENT[String(r.event)] || r.event,
    Qty: r.qty,
    "Expiry date": v(r.batch_expiry),
    "What was said": v(r.transcript)
  };
}
function patientFromSheet(r) {
  const out = {
    recorded_at: r.Time || "",
    ward: r.Ward || "",
    bed: r.Bed || "",
    patient_ref: r["IP No."] || "",
    patient_name: r["Patient name"] || "",
    patient_id: r["Patient ID"] || "",
    event: PE[String(r["What happened"] || "").toLowerCase()] || "observation",
    pulse_bpm: num(r.Pulse),
    temp_c: num(r["Temp \xB0C"]),
    spo2_pct: num(r["SpO2 %"]),
    flags: r.Warning || "",
    medications: r["Medicine given"] || "",
    notes: r.Note || "",
    transcript: r.Note || "",
    approved_by_role: r["Approved by"] || "",
    _row: r._row
  };
  const m = String(r.BP || "").match(/^\s*(\d+)\s*\/\s*(\d+)/);
  if (m) {
    out.bp_systolic = +m[1];
    out.bp_diastolic = +m[2];
  }
  const other = String(r["Other readings"] || "");
  for (const [k, lab] of OTHER) {
    const mm = other.match(new RegExp(`\\b${lab}\\s+([\\d.]+)`));
    if (mm) out[k] = num(mm[1]);
  }
  return out;
}
function supplyFromSheet(r) {
  const what = String(r["What happened"] || "").toLowerCase();
  return {
    recorded_at: r.Time || "",
    ward: r.Ward || "",
    item: r.Item || "",
    event: SE[what] || what,
    qty: num(r.Qty) || 0,
    batch_expiry: r["Expiry date"] || "",
    transcript: r["What was said"] || "",
    _row: r._row
  };
}
function itemFromSheet(r) {
  const name = String(r.Item || "").trim();
  return {
    item: name,
    unit: r.Unit || "",
    aliases: String(r["Other names"] || ""),
    lead_time_days: r["Days to deliver"] || 7,
    unit_cost_ksh: r["Price (KSh)"] || 0,
    unit_weight_kg: r["Weight per unit (kg)"] || 0,
    waste_stream: r["Waste type"] || "general"
  };
}
var ID_LETTERS = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
function newPatientId() {
  const b = new Uint8Array(6);
  crypto.getRandomValues(b);
  return "HC-" + [...b].map((x) => ID_LETTERS[x % ID_LETTERS.length]).join("");
}
function assignPatientId(row, earlier) {
  if (String(row.patient_id || "").trim()) return { ...row, patient_id: String(row.patient_id).trim().toUpperCase() };
  if (!row.patient_ref && !row.patient_name) return row;
  const ref = String(row.patient_ref || "").toUpperCase();
  const same = ref ? [...earlier].reverse().find((r) => String(r.patient_ref || "").toUpperCase() === ref && r.patient_id) : void 0;
  return { ...row, patient_id: same ? same.patient_id : newPatientId() };
}

// server/lib/numwords.ts
var W = {
  zero: [0, "ones"],
  one: [1, "ones"],
  two: [2, "ones"],
  three: [3, "ones"],
  four: [4, "ones"],
  five: [5, "ones"],
  six: [6, "ones"],
  seven: [7, "ones"],
  eight: [8, "ones"],
  nine: [9, "ones"],
  ten: [10, "teen"],
  eleven: [11, "teen"],
  twelve: [12, "teen"],
  thirteen: [13, "teen"],
  fourteen: [14, "teen"],
  fifteen: [15, "teen"],
  sixteen: [16, "teen"],
  seventeen: [17, "teen"],
  eighteen: [18, "teen"],
  nineteen: [19, "teen"],
  twenty: [20, "tens"],
  thirty: [30, "tens"],
  forty: [40, "tens"],
  fifty: [50, "tens"],
  sixty: [60, "tens"],
  seventy: [70, "tens"],
  eighty: [80, "tens"],
  ninety: [90, "tens"],
  hundred: [100, "hundred"],
  // Kiswahili
  sifuri: [0, "ones"],
  moja: [1, "ones"],
  mbili: [2, "ones"],
  tatu: [3, "ones"],
  nne: [4, "ones"],
  tano: [5, "ones"],
  sita: [6, "ones"],
  saba: [7, "ones"],
  nane: [8, "ones"],
  tisa: [9, "ones"],
  kumi: [10, "tens"],
  ishirini: [20, "tens"],
  thelathini: [30, "tens"],
  arobaini: [40, "tens"],
  hamsini: [50, "tens"],
  sitini: [60, "tens"],
  sabini: [70, "tens"],
  themanini: [80, "tens"],
  tisini: [90, "tens"],
  mia: [100, "mia"]
};
var JOIN = /* @__PURE__ */ new Set(["and", "na"]);
var POINT = /* @__PURE__ */ new Set(["point", "nukta"]);
function readNumber(t, i) {
  let cur = 0, last = "", j = i;
  while (j < t.length) {
    const w = W[t[j]];
    if (!w) {
      if (JOIN.has(t[j]) && last && W[t[j + 1]] && W[t[j + 1]][1] !== "mia") {
        j++;
        continue;
      }
      break;
    }
    const [v2, k] = w;
    if (k === "mia") {
      if (last) break;
      const n = W[t[j + 1]];
      if (n && n[1] === "ones" && n[0] > 0) {
        cur += 100 * n[0];
        j += 2;
      } else {
        cur += 100;
        j++;
      }
      last = "hundred";
      continue;
    }
    if (k === "hundred") {
      if (last !== "ones") break;
      cur = cur * 100;
      last = "hundred";
      j++;
      continue;
    }
    if (k === "ones") {
      if (last === "tens" && cur % 10 === 0) cur += v2;
      else if (last === "" || last === "hundred") cur += v2;
      else break;
    } else if (k === "teen") {
      if (last === "ones" && cur < 10) cur = cur * 100 + v2;
      else if (last === "" || last === "hundred") cur += v2;
      else break;
    } else {
      if (last === "ones" && cur < 10) cur = cur * 100 + v2;
      else if (last === "" || last === "hundred") cur += v2;
      else if (last === "tens" && v2 === 10 && cur === 0) cur += v2;
      else break;
    }
    last = k;
    j++;
  }
  return [cur, j - i];
}
var WORD = `(?:${Object.keys(W).join("|")})`;
var RUN = new RegExp(`\\b${WORD}(?:[\\s-]+(?:${WORD}|and|na|point|nukta))*\\b`, "gi");
function wordsToDigits(text) {
  return text.replace(RUN, (run) => {
    const toks = run.toLowerCase().split(/[\s-]+/);
    const out = [];
    let i = 0;
    while (i < toks.length) {
      const [n, used] = readNumber(toks, i);
      if (!used) {
        out.push(run.split(/[\s-]+/)[i]);
        i++;
        continue;
      }
      let s = String(n);
      i += used;
      if (POINT.has(toks[i]) && W[toks[i + 1]]?.[1] === "ones") {
        let d = "";
        i++;
        while (W[toks[i]]?.[1] === "ones") {
          d += W[toks[i]][0];
          i++;
        }
        s += "." + d;
      }
      out.push(s);
    }
    return out.join(" ").replace(/\b\d(?: \d){2,}\b/g, (d) => d.replace(/ /g, ""));
  });
}

// server/lib/talk.ts
var QUESTIONS = {
  bed: { en: "Which bed is this?", sw: "Ni kitanda gani?", label: "bed", word: "bed", eg: ["bed 4", "kitanda 4"] },
  patient_ref: { en: "And the IP number?", sw: "Na namba ya IP?", label: "IP number", word: "IP", eg: ["IP 20231", "IP 20231"] },
  bp: { en: "What's the blood pressure?", sw: "Presha ni ngapi?", label: "BP", word: "BP", eg: ["150 over 90", "150 juu ya 90"] },
  pulse_bpm: { en: "And the pulse?", sw: "Na mapigo ya moyo?", label: "pulse", word: "pulse", eg: ["pulse 88", "mapigo 88"] },
  temp_c: { en: "What's the temperature?", sw: "Joto ni ngapi?", label: "temperature", word: "temp", eg: ["37.2", "37.2"] },
  spo2_pct: { en: "What are the sats?", sw: "Oksijeni, yaani SpO2, ni ngapi?", label: "SpO2", word: "SpO2", eg: ["96", "96"] },
  resp_rate: { en: "How fast is the breathing, per minute?", sw: "Anapumua mara ngapi kwa dakika?", label: "breathing rate", word: "breathing", eg: ["18", "18"] },
  alert: { en: "Is the patient alert, or confused or drowsy?", sw: "Mgonjwa anajitambua, au amechanganyikiwa?", label: "alert or confused", word: "", eg: ["alert", "anajitambua"] },
  fetal_heart_bpm: { en: "What's the fetal heart rate?", sw: "Moyo wa mtoto unapiga mara ngapi?", label: "fetal heart", word: "fetal heart", eg: ["140", "140"] },
  medications: { en: "Was any medicine given? You can say none.", sw: "Amepewa dawa yoyote? Unaweza kusema hakuna.", label: "medicine given", word: "given", eg: ["paracetamol 1 gram", "paracetamol gramu 1"] }
};
var ACK = { en: ["Got it", "Okay", "Thanks", "Noted"], sw: ["Sawa", "Asante", "Nimeandika", "Poa"] };
var SORRY = {
  en: ["Sorry, I didn't catch that.", "Sorry, I missed that one."],
  sw: ["Samahani, sijasikia vizuri.", "Samahani, sijaelewa hiyo."]
};
var SKIPPED = { en: "No problem, we'll leave that one.", sw: "Sawa, tutaruka hiyo." };
var LEAVING = /* @__PURE__ */ new Set(["death", "discharge", "transfer", "ready_for_discharge"]);
var EVENTS2 = ["observation", "admission", "ready_for_discharge", "discharge", "transfer", "death"];
var NUMBER_KEYS = [
  "bp_systolic",
  "bp_diastolic",
  "pulse_bpm",
  "temp_c",
  "resp_rate",
  "spo2_pct",
  "pain_score",
  "blood_sugar_mmol",
  "urine_ml",
  "fetal_heart_bpm",
  "cervix_cm",
  "contractions_per_10min"
];
var GREETING = {
  en: "Hi! I'm listening. Which bed is this, and the IP number? Type her name on the check screen.",
  sw: "Habari! Nakusikiliza. Ni kitanda gani, na namba ya IP? Andika jina lake kwenye ukurasa wa kukagua."
};
var SAYS_SKIP = /\b(skip|don'?t have|not taken|no idea|none|nothing|sina|sijui|hakuna|haijapimwa|ruka)\b/i;
var SAYS_DONE = /\b(that'?s all|that is all|done|finish(ed)?|save it|basi|imetosha|maliza|nimemaliza)\b/i;
var BARE = /^\s*(?:(?:it'?s|it is|is|about|around|the|number|no\.?|ni|kama|namba|yake|ya)\s+)*\d/i;
var YES = /^\s*(?:yes|yeah|yep|she is|he is|ndio|ndiyo|eeh?|anajitambua|yuko sawa)\b/i;
var SW_WORDS = /\b(kitanda|namba|presha|joto|mapigo|kupumua|amepewa|dawa|sina|sijui|hakuna|ndio|ndiyo|basi|mbili|tatu|nne|tano|sita|saba|nane|tisa|kumi|mia|juu ya|nukta|anajitambua|mgonjwa|ni)\b/gi;
var EN_WORDS = /\b(bed|number|pressure|bp|pulse|temp|temperature|breathing|given|none|yes|over|point|the|is|and)\b/gi;
function guessLang(text, before) {
  const sw = (text.match(SW_WORDS) || []).length, en = (text.match(EN_WORDS) || []).length;
  if (sw > en) return "sw";
  if (en > sw) return "en";
  return before === "sw" ? "sw" : "en";
}
function labelFor(answer, asked) {
  if (!asked || SAYS_SKIP.test(answer) || SAYS_DONE.test(answer)) return "";
  if (asked === "alert") return YES.test(answer) ? "alert" : "";
  if (asked === "medications") return extract(answer).medications.length ? "" : "medications";
  if (!BARE.test(answer)) return "";
  return QUESTIONS[asked] ? asked : "";
}
function readable(messages, labels) {
  return messages.filter((m) => m.role === "user").map((m, i) => {
    const t = wordsToDigits(m.content);
    const l = labels[i];
    if (l === "alert") return `${t}, alert`;
    return l && QUESTIONS[l] ? `${QUESTIONS[l].word} ${t.replace(/^\s*(?:(?:it'?s|it is|is|about|around|the|number|no\.?|ni|kama|namba|yake|ya)\s+)*/i, "")}` : t;
  });
}
function caught(before, now2, lang) {
  const sw = lang === "sw", out = [];
  if (now2.bed && now2.bed !== before.bed) out.push(`${sw ? "kitanda" : "bed"} ${now2.bed}`);
  if (now2.patient_ref && now2.patient_ref !== before.patient_ref) out.push(`IP ${now2.patient_ref}`);
  if (now2.bp_systolic && now2.bp_systolic !== before.bp_systolic) out.push(`${sw ? "presha" : "BP"} ${now2.bp_systolic} ${sw ? "juu ya" : "over"} ${now2.bp_diastolic ?? "?"}`);
  for (const [k, en, swl] of [
    ["pulse_bpm", "pulse", "mapigo"],
    ["temp_c", "temp", "joto"],
    ["spo2_pct", "SpO2", "SpO2"],
    ["resp_rate", "breathing", "kupumua"],
    ["fetal_heart_bpm", "fetal heart", "moyo wa mtoto"]
  ])
    if (now2[k] != null && now2[k] !== before[k]) out.push(`${sw ? swl : en} ${now2[k]}`);
  if (now2.alert !== null && now2.alert !== before.alert) out.push(now2.alert ? sw ? "anajitambua" : "alert" : sw ? "amechanganyikiwa" : "confused");
  if (now2.medications.length > before.medications.length) out.push(`${sw ? "dawa" : "given"} ${now2.medications.slice(before.medications.length).join(", ")}`);
  return out;
}
var CONTROL_ONLY = new RegExp(`^\\s*(?:${SAYS_SKIP.source}|${SAYS_DONE.source}|\\s|[.,!])*\\s*$`, "i");
var has = (x) => x !== null && x !== void 0 && x !== "" && !(Array.isArray(x) && !x.length);
function missing(e, ward, skipped) {
  const keys = LEAVING.has(e.event) ? ["bed", "patient_ref"] : [
    "bed",
    "patient_ref",
    "bp",
    "pulse_bpm",
    "temp_c",
    "spo2_pct",
    "resp_rate",
    "alert",
    .../matern|labou?r|leba|uzazi/i.test(ward) ? ["fetal_heart_bpm"] : [],
    "medications"
  ];
  return keys.filter((k) => !skipped.includes(k) && !has(k === "bp" ? e.bp_systolic : e[k]));
}
function heard(nurseText) {
  const numbers = new Set((nurseText.match(/\d+(?:[.,]\d+)?/g) || []).map((n) => parseFloat(n.replace(",", "."))));
  const squashed = nurseText.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return { numbers, squashed, lower: nurseText.toLowerCase() };
}
function acceptFields(fields, nurseText) {
  const f2 = fields && typeof fields === "object" ? fields : {};
  const h = heard(nurseText);
  const out = {};
  for (const k of NUMBER_KEYS) {
    const n = Number(f2[k]);
    if (f2[k] !== null && f2[k] !== void 0 && f2[k] !== "" && Number.isFinite(n) && h.numbers.has(n)) out[k] = n;
  }
  for (const k of ["bed", "patient_ref"]) {
    const s = String(f2[k] ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 20);
    if (s && h.squashed.includes(s)) out[k] = s;
  }
  if (EVENTS2.includes(String(f2.event))) out.event = String(f2.event);
  if (typeof f2.alert === "boolean") out.alert = f2.alert;
  if (Array.isArray(f2.medications)) {
    const meds = f2.medications.map((m) => String(m).trim().slice(0, 60)).filter((m) => m && h.lower.includes(m.toLowerCase().split(/\s+/)[0]));
    if (meds.length) out.medications = meds.slice(0, 10);
  }
  if (typeof f2.notes === "string" && f2.notes.trim()) out.notes = f2.notes.trim().slice(0, 400);
  return out;
}
function readBack(e, lang) {
  const sw = lang === "sw";
  const parts = [];
  if (e.bed) parts.push(`${sw ? "kitanda" : "bed"} ${e.bed}`);
  if (e.patient_ref) parts.push(`IP ${e.patient_ref}`);
  if (e.bp_systolic) parts.push(`${sw ? "presha" : "BP"} ${e.bp_systolic} ${sw ? "juu ya" : "over"} ${e.bp_diastolic ?? "?"}`);
  if (e.pulse_bpm != null) parts.push(`${sw ? "mapigo" : "pulse"} ${e.pulse_bpm}`);
  if (e.temp_c != null) parts.push(`${sw ? "joto" : "temp"} ${e.temp_c}`);
  if (e.spo2_pct != null) parts.push(`SpO2 ${e.spo2_pct}`);
  if (e.resp_rate != null) parts.push(`${sw ? "kupumua" : "breathing"} ${e.resp_rate}`);
  if (e.fetal_heart_bpm != null) parts.push(`${sw ? "moyo wa mtoto" : "fetal heart"} ${e.fetal_heart_bpm}`);
  if (e.medications.length) parts.push(`${sw ? "dawa" : "given"} ${e.medications.join(", ")}`);
  return (sw ? "Nimeandika: " : "Here's what I have: ") + (parts.join(", ") || (sw ? "hakuna vipimo" : "no readings")) + (sw ? ". Tafadhali kagua visanduku kisha uidhinishe." : ". Please check the boxes, then approve.");
}
var SYSTEM = `You are HatuaCare's charting helper. A nurse or midwife in a Kenyan hospital is talking to you to fill ONE row of the ward's Kardex sheet. Talk like a kind, quick colleague at the nurses' station.

Return JSON only: {"fields": {...}, "skipped": [...], "say": "...", "done": false}

fields: every value the nurse actually said in this whole conversation, with these keys only: bed, patient_ref, event (observation | admission | ready_for_discharge | discharge | transfer | death), bp_systolic, bp_diastolic, pulse_bpm, temp_c, resp_rate, spo2_pct, pain_score, blood_sugar_mmol, urine_ml, fetal_heart_bpm, cervix_cm, contractions_per_10min, medications (list of strings), alert (true if alert or oriented, false if confused, drowsy or unresponsive), notes (one short Kardex sentence from her words). Numbers as digits. If she corrects a value, use the corrected one. NEVER guess or fill in a value she did not say.
skipped: keys from the missing list that she said she doesn't have, didn't take, or that don't apply ("none", "sina", "hakuna"). Use "bp" for blood pressure.
say: what you say next, spoken aloud: one or two short sentences. Ask for the next one or two columns from the missing list, in order. Don't read back every number. If a reading sounds impossible (temp 83, SpO2 104, pulse 900), ask her to say it again.
done: true when the missing list is empty, or she says that's all, basi or imetosha.

Rules:
- Reply in the language she uses: English, Kiswahili or a mix.
- Never ask for or repeat a patient's name. The nurse types the name on the check screen, and it is hidden from you as [name]. If you see [name], leave it out of fields.
- Don't give a diagnosis or a drug dose. HatuaCare shows the warnings itself.`;
async function askModel(messages, ward, have, still) {
  const c = config();
  if (!c.key) return null;
  const filled = Object.entries(toRow(have)).filter(([k, x]) => has(x) && !["transcript", "recorded_at", "flags", "news_score", "notes", "patient_name"].includes(k)).map(([k, x]) => `${k}=${x}`).join(", ");
  try {
    const r = await fetch(`${c.url}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(2e4),
      body: JSON.stringify({
        model: c.model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM },
          // the patient's name never goes to the AI service
          ...messages.map((m) => ({ ...m, content: withoutName(m.content) })),
          { role: "system", content: `Ward: ${ward || "not said"}. Filled so far: ${filled || "nothing"}. Still missing, in order: ${still.map((k) => QUESTIONS[k].label).join(", ") || "nothing"}. Keys for the missing list: ${still.join(", ") || "none"}.` }
        ]
      })
    });
    if (!r.ok) return null;
    const d = await r.json();
    const text = d.choices?.[0]?.message?.content || "";
    const out = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    return { ...out, model: c.model };
  } catch {
    return null;
  }
}
async function turn(messages, ward, langIn, stateIn) {
  const userMsgs = messages.filter((m2) => m2.role === "user");
  const state = {
    skipped: (stateIn.skipped || []).filter((k) => k in QUESTIONS),
    asked: stateIn.asked && stateIn.asked in QUESTIONS ? stateIn.asked : "",
    warned: (stateIn.warned || []).map(String).slice(0, 20),
    labels: (Array.isArray(stateIn.labels) ? stateIn.labels : []).map((l) => String(l) in QUESTIONS ? String(l) : "").slice(0, userMsgs.length),
    lang: stateIn.lang === "sw" ? "sw" : "en"
  };
  const last = userMsgs.at(-1)?.content || "";
  const lang = langIn === "sw" || langIn === "en" ? langIn : guessLang(userMsgs.map((x) => x.content).join(" "), state.lang);
  state.lang = lang;
  if (!userMsgs.length) {
    return {
      say: GREETING[lang],
      done: false,
      row: null,
      missing: [QUESTIONS.bed.label, QUESTIONS.patient_ref.label],
      state: { ...state, asked: "bed" },
      ai: false,
      lang,
      voice: Boolean(config().key)
    };
  }
  while (state.labels.length < userMsgs.length - 1) state.labels.push("");
  state.labels[userMsgs.length - 1] = labelFor(wordsToDigits(last), state.asked);
  const said = readable(messages, state.labels);
  const nurseText = said.join(". ");
  const before = extract(said.slice(0, -1).join(". "), ward);
  const e = extract(nurseText, ward);
  let still = missing(e, ward, state.skipped);
  let ui = 0;
  const forModel = messages.map((m2) => m2.role === "user" ? { role: m2.role, content: said[ui++] } : m2);
  const m = await askModel(forModel, ward, e, still);
  let say = "", done = false;
  const skippedNow = state.asked && SAYS_SKIP.test(last) && !state.skipped.includes(state.asked);
  if (m) {
    Object.assign(e, acceptFields(m.fields, nurseText));
    for (const k of Array.isArray(m.skipped) ? m.skipped.map(String) : []) if (k in QUESTIONS && !state.skipped.includes(k)) state.skipped.push(k);
    say = String(m.say || "").slice(0, 400);
    done = m.done === true;
  } else if (skippedNow) {
    state.skipped.push(state.asked);
  }
  if (!e.notes) e.notes = userMsgs.filter((x) => !CONTROL_ONLY.test(x.content)).map((x) => x.content).join(". ").slice(0, 400);
  rescore(e);
  still = missing(e, ward, state.skipped);
  if (!still.length || SAYS_DONE.test(last)) done = true;
  const fresh = e.flags.filter((f2) => !state.warned.includes(f2));
  state.warned.push(...fresh);
  const warning = fresh.length ? `${lang === "sw" ? "Tahadhari" : "Warning"}: ${fresh.join(". ")}. ` : "";
  if (done) say = readBack(e, lang);
  else if (!say) {
    const n = userMsgs.length;
    const got = caught(before, e, lang);
    const next = QUESTIONS[still[0]];
    const ask2 = next[lang];
    if (got.length) say = `${ACK[lang][n % ACK[lang].length]}, ${got.join(", ")}. ${ask2}`;
    else if (skippedNow) say = `${SKIPPED[lang]} ${ask2}`;
    else if (state.asked === still[0]) say = `${SORRY[lang][n % 2]} ${ask2} ${lang === "sw" ? "Kwa mfano" : "For example"}, "${next.eg[lang === "sw" ? 1 : 0]}".`;
    else say = ask2;
  }
  state.asked = done ? "" : still[0] || "";
  return {
    say: warning + say,
    done,
    row: toRow(e),
    missing: still.map((k) => QUESTIONS[k].label),
    state,
    ai: Boolean(m),
    model: m?.model || "",
    lang,
    voice: Boolean(config().key)
  };
}
async function speech(text) {
  const c = config();
  const input = text.trim().slice(0, 200);
  if (!c.key || !input) return null;
  try {
    const r = await fetch(`${c.url}/audio/speech`, {
      method: "POST",
      headers: { Authorization: `Bearer ${c.key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(15e3),
      body: JSON.stringify({
        model: process.env.TTS_MODEL || "canopylabs/orpheus-v1-english",
        voice: process.env.TTS_VOICE || "hannah",
        input,
        response_format: "wav"
      })
    });
    if (!r.ok) {
      console.error("[HatuaCare] voice:", r.status, (await r.text()).slice(0, 200));
      return null;
    }
    return await r.arrayBuffer();
  } catch {
    return null;
  }
}
function cleanMessages(input) {
  return (Array.isArray(input) ? input : []).filter((m) => !!m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string").map((m) => ({ role: m.role, content: m.content.slice(0, 1e3) })).slice(-30);
}

// server/lib/words.json
var words_default = {
  order: [
    "Summary",
    "Stock",
    "Patients",
    "Supplies",
    "Items",
    "Sources"
  ],
  about: {
    Summary: {
      what: "The eight numbers the in-charge needs at the start of a shift. Nobody types here. Each number is counted from the other tabs, and you can tap it to see the rows behind it.",
      breakdown: [
        {
          term: "Patients waiting to go home",
          means: "Marked 'Ready to go home' in Patients, with no 'Discharged' row after it for the same IP number."
        },
        {
          term: "Out of stock / to order",
          means: "Counted from the 'What to do' column in Stock."
        },
        {
          term: "Money on shelves we don't need",
          means: "Stock above 60 days of use, times the price in Items."
        },
        {
          term: "Money lost",
          means: "Everything marked Expired or Wasted in Supplies, times its price."
        },
        {
          term: "Waste and carbon",
          means: "Weight of what was used, expired or wasted (from Items), and the carbon from burning it."
        }
      ],
      can_add: false
    },
    Stock: {
      what: "One line for each item in each ward. It shows how much is left, how fast the ward uses it, and what to do next.",
      breakdown: [
        {
          term: "In stock",
          means: "The last count, plus what was received, minus what was used, expired or wasted since that count."
        },
        {
          term: "Used per day",
          means: "What nurses said they used in the last 14 days, divided by 14."
        },
        {
          term: "Days left",
          means: "In stock divided by used per day."
        },
        {
          term: "What to do",
          means: "Out: ask stores today. Order: fewer days left than twice the delivery time. Too much: more than 60 days left, so don't order. OK: nothing to do."
        },
        {
          term: "Move",
          means: "When one ward has too much and another has run out, move it before anyone buys more."
        }
      ],
      can_add: false
    },
    Patients: {
      what: "Every patient note a nurse spoke and approved, one row per note. Find a patient by name, Patient ID, bed or IP number. Names stay in this sheet and are never sent to an AI service.",
      breakdown: [
        {
          term: "What happened",
          means: "Check, Admitted, Ready to go home, Discharged, Transferred or Died."
        },
        {
          term: "Other readings",
          means: "Anything without its own column: breathing rate, fetal heart, cervix, sugar, NEWS score."
        },
        {
          term: "Warning",
          means: "Set by HatuaCare when a reading is dangerous. It asks for a review. It isn't a diagnosis."
        },
        {
          term: "Note",
          means: "The nurse's own words, as she approved them."
        }
      ],
      can_add: false
    },
    Supplies: {
      what: "Every supply a nurse mentioned: used, received, counted, expired or wasted. The last column keeps the words she said, so you can always see where a number came from.",
      breakdown: [
        {
          term: "What happened",
          means: "Used, Received, Counted (a stock take), Expired or Wasted (broken, dropped, opened and not used)."
        },
        {
          term: "Expiry date",
          means: "Only for stock received. Used to warn about batches that will expire before the ward uses them."
        },
        {
          term: "What was said",
          means: "The sentence the nurse spoke or typed. If a number looks wrong, check here first."
        }
      ],
      can_add: true
    },
    Items: {
      what: "The list of things the ward keeps. The in-charge fills it in once. Price and days to deliver drive the Stock tab. Other names is how HatuaCare knows that glavu means gloves.",
      breakdown: [
        {
          term: "Price (KSh)",
          means: "What one unit costs. Use your KEMSA or supplier price. The prices here are examples."
        },
        {
          term: "Days to deliver",
          means: "From asking stores to having it on the ward."
        },
        {
          term: "Weight per unit (kg)",
          means: "Used for the waste and carbon numbers."
        },
        {
          term: "Waste type",
          means: "Infectious, sharps or pharmaceutical (burned), or general."
        }
      ],
      can_add: true
    },
    Sources: {
      what: "Where every number and rule in HatuaCare comes from, with a link you can open.",
      breakdown: [],
      can_add: false
    }
  },
  sources: [
    {
      Source: "Hatua Care nurse survey (Google Form)",
      "Used for": "Why we built it: paperwork hours, Kardex pain, voice with approval, languages, who should pay",
      Notes: "7 nurses and midwives, mostly Machakos, Nov 2026. Small sample: a direction, not a national figure.",
      Link: "https://docs.google.com/forms/d/e/1FAIpQLSd_j-zLTYr8w69gEfFEcRL58zguhUh_x19EQKeudfkD19ZKyw/viewform"
    },
    {
      Source: "Ministry of Health: Basic Obstetric Protocols (2026)",
      "Used for": "Every clinical answer from the Advisor, with the page number",
      Notes: "Summarised in our own words in hatuacare/data/guidelines.json. Not yet checked by a Kenyan midwife.",
      Link: "https://www.health.go.ke/sites/default/files/2026-02/Basic%20Obstetric%20Protocols%202026_shareable_DO%20NOT%20USE%20FOR%20PRINT.pdf"
    },
    {
      Source: "Digital Health Act, 2023 and the 2025 Digital Health regulations",
      "Used for": "How patient records, names and IDs are handled; DHA certification",
      Notes: "A tool holding real patient records needs Digital Health Agency certification.",
      Link: "https://new.kenyalaw.org/akn/ke/act/2023/15/eng@2023-11-24"
    },
    {
      Source: "Digital Health Agency (DHA)",
      "Used for": "Standards, certification and the Client Registry",
      Notes: "",
      Link: "https://dha.go.ke/resource"
    },
    {
      Source: "Health Track case-study dataset (simulated)",
      "Used for": "The 32-country case study in analysis/",
      Notes: "Synthetic data. Not to be cited as real-world evidence.",
      Link: "https://drive.google.com/drive/folders/1yzjchjj5GMOLUcM-bXeISxjlqzgCXSly"
    },
    {
      Source: "Health System Recovery Dashboard (our analysis)",
      "Used for": "Kenya: efficiency rank 28 of 32, 8.5% vacancies, ED 44% recovered",
      Notes: "Built from the synthetic case-study data.",
      Link: "https://claude.ai/artifact/SUjXsPtSvBAYPLrSYjWnfi"
    },
    {
      Source: "Royal College of Physicians: NEWS2",
      "Used for": "The early warning score on each patient note",
      Notes: "Six readings: breathing rate, oxygen, temperature, systolic BP, pulse, alertness.",
      Link: "https://www.rcp.ac.uk/resources/national-early-warning-score-news-2/"
    },
    {
      Source: "Rizan et al. (2021), The carbon footprint of waste streams in a UK hospital",
      "Used for": "1.074 kg CO2e per kg of waste burned",
      Notes: "UK study. Approximate for Kenyan incinerators.",
      Link: "https://rcem.ac.uk/wp-content/uploads/2023/03/Rizan-Hospital-Waste-2021.pdf"
    },
    {
      Source: "Kenya Data Protection Act, 2019",
      "Used for": "Patient names and IDs handled as sensitive personal data; names never sent to an AI service",
      Notes: "",
      Link: "https://new.kenyalaw.org/akn/ke/act/2019/24"
    },
    {
      Source: "OpenJarvis",
      "Used for": "Speech to text on the ward laptop",
      Notes: "Open source, runs locally.",
      Link: "https://github.com/open-jarvis/openjarvis"
    },
    {
      Source: "Items tab prices and weights",
      "Used for": "Money and waste numbers",
      Notes: "Example values. Replace with your own KEMSA or supplier prices.",
      Link: ""
    }
  ],
  filters: {
    Stock: [
      "Ward",
      "What to do"
    ],
    Patients: [
      "Ward",
      "What happened"
    ],
    Supplies: [
      "Ward",
      "Item",
      "What happened"
    ],
    Items: [
      "Waste type"
    ],
    Sources: []
  }
};

// server/lib/views.ts
var ORDER = words_default.order;
var ABOUT = words_default.about;
function links(base, gids) {
  const root = base.split("#")[0].split("/edit")[0] + "/edit";
  return Object.fromEntries(ORDER.map((t) => [t, t in gids ? `${root}#gid=${gids[t]}` : root]));
}
var rowLink = (url, row) => row && url.includes("#gid=") ? `${url}&range=A${row}` : "";
function stockRows(ledger, cat, today) {
  return stockStatus(ledger, cat, today).map((s) => ({
    Ward: s.ward,
    Item: s.item,
    "In stock": s.on_hand,
    "Used per day": s.daily_use,
    "Days left": s.days_of_cover ?? "",
    "What to do": s.action.startsWith("Stock-out") ? "Out: request today" : s.action.startsWith("Order") ? `Order ${s.suggested_order}` : s.action.startsWith("Overstocked") ? "Too much: don't order" : "OK",
    Move: s.transfer || "",
    _source: `Worked out from ${s.item} rows in Supplies for ${s.ward}`,
    _goto: { tab: "Supplies", filters: { Ward: s.ward, Item: s.item } }
  }));
}
function summary(notes, ledger, cat, now2) {
  const today = now2.slice(0, 10);
  const stock = stockRows(ledger, cat, today);
  const raw = stockStatus(ledger, cat, today);
  const cap = capacity(notes, now2);
  const w = wasteSummary(ledger, cat);
  const n = (p) => stock.filter((s) => p(String(s["What to do"]))).length;
  const tied = raw.reduce((t, s) => t + s.excess_value_ksh, 0);
  const exp = raw.reduce((t, s) => t + s.expiry_risk_ksh, 0);
  const kg = Math.round(Object.values(w.waste_kg).reduce((a, b) => a + Number(b), 0) * 10) / 10;
  const ksh = (x) => `KSh ${x.toLocaleString("en-KE")}`;
  return [
    {
      key: "waiting",
      label: "Patients ready to go home but still in a bed",
      value: cap.beds_blocked_now,
      hint: "Each one is a bed another patient could use today.",
      tone: cap.beds_blocked_now ? "bad" : "",
      goto: { tab: "Patients", filters: { "What happened": "Ready to go home" } }
    },
    {
      key: "out",
      label: "Items out of stock",
      value: n((t) => t.startsWith("Out")),
      hint: "Ask stores today.",
      tone: n((t) => t.startsWith("Out")) ? "bad" : "",
      goto: { tab: "Stock", filters: { "What to do": "Out: request today" } }
    },
    {
      key: "order",
      label: "Items to order",
      value: n((t) => t.startsWith("Order")),
      hint: "Order before they run out.",
      tone: n((t) => t.startsWith("Order")) ? "warn" : "",
      goto: { tab: "Stock", filters: { "What to do": "Order*" } }
    },
    {
      key: "tied",
      label: "Money on shelves we don't need",
      value: ksh(tied),
      hint: "More than 60 days of stock. Move it or don't buy more.",
      tone: tied ? "good" : "",
      goto: { tab: "Stock", filters: { "What to do": "Too much: don't order" } }
    },
    {
      key: "expiring",
      label: "May expire before it's used",
      value: ksh(exp),
      hint: "Use these first, or send them to a busier ward.",
      tone: exp ? "bad" : "",
      goto: { tab: "Supplies", filters: { "What happened": "Received" } }
    },
    {
      key: "lost",
      label: "Money lost to expiry and breakage",
      value: ksh(w.lost_ksh),
      hint: "Money that bought nothing.",
      tone: w.lost_ksh ? "bad" : "",
      goto: { tab: "Supplies", filters: { "What happened": "Expired|Wasted" } }
    },
    { key: "kg", label: "Waste from supplies", value: `${kg} kg`, hint: `Avoidable: ${w.avoidable_kg} kg`, goto: { tab: "Supplies", filters: {} } },
    {
      key: "co2",
      label: "Carbon from burning it",
      value: `${w.kg_co2e} kg CO2e`,
      hint: `Avoidable: ${w.avoidable_kg_co2e} kg. Factor from Rizan et al. 2021 (see Sources).`,
      goto: { tab: "Sources", filters: {} }
    }
  ];
}
function view(tab, d) {
  const L = links(d.sheetUrl, d.gids);
  const a = ABOUT[tab];
  const base = {
    tab,
    what: a.what,
    breakdown: a.breakdown,
    sheet_link: L[tab],
    can_add: a.can_add,
    filters: words_default.filters[tab] || [],
    connected: Object.keys(d.gids).length > 0
  };
  if (tab === "Summary") return { ...base, cards: summary(d.notes, d.ledger, d.cat, d.now), columns: [], rows: [] };
  if (tab === "Stock") return {
    ...base,
    columns: ["Ward", "Item", "In stock", "Used per day", "Days left", "What to do", "Move"],
    rows: stockRows(d.ledger, d.cat, d.now.slice(0, 10))
  };
  if (tab === "Sources") return { ...base, columns: ["Source", "Used for", "Notes", "Link"], rows: words_default.sources };
  if (tab === "Items") return { ...base, columns: ITEM_COLS, rows: d.cat.map((c) => ({
    Item: c.item,
    Unit: c.unit,
    "Price (KSh)": c.unit_cost_ksh,
    "Days to deliver": c.lead_time_days,
    "Weight per unit (kg)": c.unit_weight_kg,
    "Waste type": c.waste_stream,
    "Other names": c.aliases.slice(0, -1).join(", "),
    _source: "Set by the ward in-charge"
  })) };
  const isP = tab === "Patients";
  const src = isP ? d.notes : d.ledger;
  const rows = src.map((r) => {
    const f2 = isP ? patientToSheet(r) : supplyToSheet(r);
    return {
      ...f2,
      Time: String(f2.Time ?? ""),
      _link: rowLink(L[tab], r._row),
      _row: r._row,
      _source: isP ? `Spoken by a ${r.approved_by_role || "nurse"} and approved at ${f2.Time}` : `Said: \u201C${r.transcript || "typed in the app"}\u201D`
    };
  }).sort((x, y) => String(y.Time).localeCompare(String(x.Time)));
  return { ...base, columns: isP ? PATIENT_COLS : SUPPLY_COLS, rows };
}

// server/api.mts
var COOKIE = "hc_session";
var json = (data, status2 = 200, headers = {}) => new Response(JSON.stringify(data), { status: status2, headers: { "Content-Type": "application/json", ...headers } });
var VITALS = [
  "bed",
  "patient_ref",
  "temp_c",
  "bp_systolic",
  "pulse_bpm",
  "resp_rate",
  "spo2_pct",
  "fetal_heart_bpm",
  "cervix_cm",
  "pain_score",
  "blood_sugar_mmol",
  "urine_ml"
];
function cookie(req, name) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? m[1] : void 0;
}
async function load(parts) {
  const [notes, ledger, items] = await Promise.all([
    parts.includes("notes") ? readTab("Patients").then((r) => r.map(patientFromSheet)) : Promise.resolve([]),
    parts.includes("ledger") ? readTab("Supplies").then((r) => r.map(supplyFromSheet)) : Promise.resolve([]),
    parts.includes("items") ? readTab("Items").then((r) => r.filter((x) => x.Item && x.Unit).map(itemFromSheet)).catch(() => []) : Promise.resolve([])
  ]);
  const cat = loadCatalogue(items.length ? items : null);
  return { notes, ledger, cat };
}
var api_default = async (req) => {
  const path = new URL(req.url).pathname.replace(/^\/api/, "") || "/";
  const early = readSession(cookie(req, COOKIE));
  const ws = early && !path.startsWith("/auth/") && !isEnvUser(early.email) ? await wsForEmail(early.email) : null;
  return runWs(ws, () => handle(req, ws));
};
var SIGNED_OUT = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure`;
async function handle(req, ws) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api/, "") || "/";
  const method = req.method;
  const body = method === "POST" ? await req.json().catch(() => ({})) : {};
  const authOn = process.env.HATUA_AUTH !== "off";
  try {
    if (path === "/status") {
      const jarvis = process.env.OPENJARVIS_URL;
      let speech2 = { available: false };
      if (jarvis) {
        try {
          speech2 = await (await fetch(`${jarvis}/v1/speech/health`)).json();
        } catch {
        }
      }
      return json({
        openjarvis_url: jarvis || "",
        speech: speech2,
        sheet_connected: linked(),
        sheet_url: sheetUrl(),
        facility: ws?.facility || process.env.HATUA_FACILITY || "",
        county: ws?.county || "",
        wards: ws?.wards || [],
        workspace: Boolean(ws)
      });
    }
    if (path === "/auth/request" && method === "POST") return json(await requestCode(String(body.email || body.phone || "")));
    if (path === "/auth/register" && method === "POST") {
      const email = String(body.email || "");
      const invitedOnly = await onlyInvited(email);
      if (!invitedOnly && await knownEmail(email)) return json({ ok: false, reason: "exists", message: "This email already has an account. Choose Sign in." });
      if (invitedOnly) await dropInvite(email);
      const r = await register(body);
      if (!r.ok) return json(r);
      return json(await requestCode(email));
    }
    if (path === "/auth/options") return json({ roles: ROLES, levels: LEVELS, counties: COUNTIES });
    if (path === "/auth/verify" && method === "POST") {
      const r = await verify(String(body.email || body.phone || ""), String(body.code || ""));
      if (r.ok) {
        const s = encodeURIComponent(String(r.session));
        delete r.session;
        return json(r, 200, { "Set-Cookie": `${COOKIE}=${s}; Path=/; Max-Age=${SESSION_TTL}; HttpOnly; SameSite=Lax; Secure` });
      }
      return json(r);
    }
    if (path === "/auth/me") {
      if (!authOn) return json({ signed_in: true, name: "Demo", role: "", auth: false });
      const s = readSession(cookie(req, COOKIE));
      if (s && await revoked(s.email)) return json({ signed_in: false, auth: true }, 200, { "Set-Cookie": SIGNED_OUT });
      return json({ signed_in: Boolean(s), ...s || {}, auth: true });
    }
    if (path === "/auth/logout" && method === "POST") return json({ ok: true }, 200, { "Set-Cookie": SIGNED_OUT });
    if (path === "/auth/state") return json({ status: await status(url.searchParams.get("email") || "") });
    if (path === "/auth/decide") {
      const phone = await demoDecide(url.searchParams.get("token") || "", url.searchParams.get("choice") || "");
      return new Response(`<meta name=viewport content="width=device-width"><div style="font-family:Arial;max-width:420px;margin:60px auto">
        <b style="color:#3730A3">HatuaCare</b><h2>${phone ? "Done" : "This link has already been used"}</h2></div>`, { headers: { "Content-Type": "text/html" } });
    }
    const me = readSession(cookie(req, COOKIE));
    if (authOn && !me) return json({ detail: "Please sign in" }, 401);
    if (authOn && me && await revoked(me.email)) return json({ detail: "Please sign in" }, 401, { "Set-Cookie": SIGNED_OUT });
    const who = me?.role || "Nurse";
    if (path === "/transcribe") {
      const jarvis = process.env.OPENJARVIS_URL;
      if (!jarvis) return json({ detail: "OpenJarvis isn't connected; using the phone's own voice typing." }, 502);
      const r = await fetch(`${jarvis}/v1/speech/transcribe`, { method: "POST", body: await req.formData() });
      return json(await r.json(), r.status);
    }
    if (path === "/extract" && method === "POST") {
      const { cat, notes, ledger } = await load(["items", "notes", "ledger"]);
      const now2 = nowLocal();
      const row = toRow(extract(String(body.transcript || ""), String(body.ward || ""), now2));
      row.facility = ws?.facility || process.env.HATUA_FACILITY || "";
      const supplies = extractSupplies(String(body.transcript || ""), cat, String(body.ward || ""), now2);
      const isNote = VITALS.some((k) => row[k] !== null && row[k] !== "") || row.event !== "observation";
      row.is_patient_note = isNote || !supplies.length;
      row.supplies = supplies;
      row.next_rows = { Patients: notes.length + 2, Supplies: ledger.length + 2 };
      row.sheet_preview = { Patients: patientToSheet(row), Supplies: supplies.map((x) => supplyToSheet({ ...x })) };
      return json(row);
    }
    if (path === "/talk" && method === "POST") {
      const t = await turn(
        cleanMessages(body.messages),
        String(body.ward || "").slice(0, 40),
        String(body.lang || ""),
        body.state && typeof body.state === "object" ? body.state : {}
      );
      if (t.row) {
        const row = t.row;
        row.facility = ws?.facility || process.env.HATUA_FACILITY || "";
        row.is_patient_note = true;
        row.supplies = [];
        row.sheet_preview = { Patients: patientToSheet(row), Supplies: [] };
        if (t.done) row.next_rows = { Patients: (await load(["notes"])).notes.length + 2 };
      }
      return json(t);
    }
    if (path === "/speak" && method === "POST") {
      const audio = await speech(String(body.text || ""));
      if (!audio) return json({ detail: "No natural voice set up" }, 404);
      return new Response(audio, { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
    }
    if (path === "/approve" && method === "POST") {
      const row = { ...body.row };
      if (!row.transcript) return json({ detail: "Nothing to save" }, 400);
      const supplies = (row.supplies || []).filter((s) => !["", "0", 0, null, void 0].includes(s.qty));
      const isNote = row.is_patient_note !== false;
      delete row.supplies;
      delete row.is_patient_note;
      delete row.next_rows;
      delete row.sheet_preview;
      const out = { saved_on_device: !linked(), sent: 0, queued: 0, rows: {} };
      if (isNote) {
        row.approved_by_role = who;
        let earlier = [];
        if (!row.patient_id && row.patient_ref) {
          try {
            earlier = (await load(["notes"])).notes;
          } catch {
          }
        }
        Object.assign(row, assignPatientId(row, earlier));
        const r = await append("Patients", PATIENT_COLS, [patientToSheet(row)]);
        out.sent = Number(out.sent) + 1;
        out.rows.Patients = r.first;
      }
      if (supplies.length) {
        for (const s of supplies) {
          s.qty = Number(s.qty);
          s.ward = s.ward || row.ward || "";
        }
        const r = await append("Supplies", SUPPLY_COLS, supplies.map(supplyToSheet));
        out.sent = Number(out.sent) + supplies.length;
        out.rows.Supplies = r.first;
      }
      out.stock_rows = supplies.length;
      if (isNote) out.patient_id = row.patient_id || "";
      if (ws && !ws.steps.note) {
        ws.steps.note = true;
        await saveWs(ws);
      }
      return json(out);
    }
    if (path === "/onboard") {
      if (!ws) return json({ legacy: true });
      return json({ legacy: false, ...publicWs(ws), mine: ws.owner === me?.email, staff: await staffOf(ws), counties: COUNTIES, levels: LEVELS, roles: ROLES });
    }
    if (path.startsWith("/onboard/") && method === "POST") {
      if (!ws) return json({ detail: "This workspace was set up by the admin." }, 400);
      if (ws.owner !== me?.email) return json({ detail: "Only the person who set up the facility can change this." }, 403);
      if (isDemo(me?.email)) return json({ detail: "The demo is shared by every visitor, so its set-up can't be changed. Create an account for your facility to try set-up." }, 403);
      const step = path.slice("/onboard/".length);
      if (step === "facility") {
        ws.facility = String(body.facility || ws.facility).replace(/[<>]/g, "").trim().slice(0, 80) || ws.facility;
        ws.county = COUNTIES.includes(String(body.county)) ? String(body.county) : ws.county;
        ws.level = LEVELS.includes(String(body.level)) ? String(body.level) : ws.level;
      } else if (step === "wards") {
        ws.wards = cleanWards(body.wards);
        ws.steps.wards = ws.wards.length > 0;
      } else if (step === "sheet-test") {
        return json(await testSheet(String(body.link || ""), String(body.secret || "")));
      } else if (step === "sheet") {
        const t = await testSheet(String(body.link || ""), String(body.secret || ""));
        if (!t.ok) return json(t);
        ws.webhook = String(body.link).trim();
        ws.secret = String(body.secret).trim();
        ws.sheetUrl = validSheetUrl(String(body.sheet_url || "")) ? String(body.sheet_url).trim() : "";
        ws.steps.sheet = true;
      } else if (step === "sheet-skip") {
        ws.webhook = "";
        ws.secret = "";
        ws.steps.sheet = true;
      } else if (step === "team") {
        const added = await addStaff(ws, body.people || [], (e) => runWs(null, () => knownEmail(e)));
        ws.steps.team = true;
        await saveWs(ws);
        return json({ ok: true, added, ...publicWs(ws), staff: await staffOf(ws) });
      } else if (step === "sample") {
        ws.sample = body.on === true;
        await clearLocal(ws);
      } else if (step === "skip") {
        const k = String(body.step || "");
        if (k in ws.steps) ws.steps[k] = true;
      } else return json({ detail: "No such step" }, 404);
      await saveWs(ws);
      return json({ ok: true, ...publicWs(ws) });
    }
    if (path === "/sync") {
      const { notes, ledger, cat } = await load(["notes", "ledger", "items"]);
      return json({ ok: true, at: nowLocal(), patients: notes.length, supplies: ledger.length, items: cat.length });
    }
    if (path === "/notes") return json((await load(["notes"])).notes.slice(-200));
    if (path === "/handover") return json(handover((await load(["notes"])).notes));
    if (path === "/alerts") {
      const { notes, ledger, cat } = await load(["notes", "ledger", "items"]);
      const found = await build(notes, ledger, cat);
      const team = await notifyTeam(found);
      const counts = Object.fromEntries(["urgent", "action", "info"].map((l) => [l, found.filter((a) => a.level === l).length]));
      return json({ alerts: found, team, counts });
    }
    const done = path.match(/^\/alerts\/([^/]+)\/done$/);
    if (done && method === "POST") {
      await markDone(done[1], me?.name || who);
      return json({ ok: true });
    }
    if (path === "/advisor" && method === "POST") {
      const messages = (body.messages || []).filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string").slice(-12);
      if (!messages.length || messages.at(-1).role !== "user") return json({ detail: "Ask a question first." }, 400);
      let context = "";
      if (body.use_ward !== false && linked()) {
        try {
          const d = await load(["notes", "ledger", "items"]);
          const now2 = nowLocal();
          const sum = view("Summary", { ...d, now: now2, sheetUrl: sheetUrl(), gids: {} });
          const st = view("Stock", { ...d, now: now2, sheetUrl: sheetUrl(), gids: {} });
          const found = await build(d.notes, d.ledger, d.cat, now2);
          context = wardContext(sum.cards, found, st.rows);
        } catch {
        }
      }
      return json(await ask(messages, body.answer_now === true, context));
    }
    if (path === "/advisor/info") return json({ ready: Boolean(config().key), model: config().model });
    if (path === "/sheet") return json({ tabs: ORDER, sheet_url: sheetUrl(), connected: linked() });
    const tabM = path.match(/^\/sheet\/([A-Za-z]+)$/);
    if (tabM) {
      const tab = tabM[1];
      if (!ORDER.includes(tab)) return json({ detail: "No such tab" }, 404);
      if (method === "POST") return json(await addRow(tab, body, who));
      const [d, gids] = await Promise.all([load(["notes", "ledger", "items"]), tabIds()]);
      return json(view(tab, { ...d, now: nowLocal(), sheetUrl: sheetUrl(), gids }));
    }
    return json({ detail: "Not found" }, 404);
  } catch (e) {
    return json({ detail: e instanceof Error ? e.message : String(e) }, 502);
  }
}
async function addRow(tab, b, who) {
  if (tab === "Supplies") {
    const { cat } = await load(["items"]);
    const it = cat.find((c) => c.item.toLowerCase() === String(b.Item || "").trim().toLowerCase());
    if (!it) throw new Error(`'${b.Item}' is not in Items. Add it there first.`);
    const ev = { used: "use", received: "receive", counted: "count", expired: "expire", wasted: "waste" };
    const e = ev[String(b["What happened"] || "").toLowerCase()];
    if (!e) throw new Error("What happened must be Used, Received, Counted, Expired or Wasted.");
    const qty = Number(b.Qty);
    if (isNaN(qty)) throw new Error("Qty must be a number.");
    const r = await append("Supplies", SUPPLY_COLS, [supplyToSheet({
      recorded_at: nowLocal(),
      ward: b.Ward || "",
      item: it.item,
      event: e,
      qty,
      batch_expiry: b["Expiry date"] || "",
      transcript: `Typed in the app by ${who}`
    })]);
    return { sent: 1, row: r.first };
  }
  if (tab === "Items") {
    if (!String(b.Item || "").trim()) throw new Error("Give the item a name.");
    const r = await append("Items", ITEM_COLS, [{
      Item: b.Item,
      Unit: b.Unit || "piece",
      "Price (KSh)": Number(b["Price (KSh)"] || 0),
      "Days to deliver": Number(b["Days to deliver"] || 7),
      "Weight per unit (kg)": Number(b["Weight per unit (kg)"] || 0),
      "Waste type": b["Waste type"] || "general",
      "Other names": b["Other names"] || ""
    }]);
    return { sent: 1, row: r.first };
  }
  throw new Error("Rows can only be added to Supplies and Items.");
}

// server/vercel-entry.ts
var vercel_entry_default = {
  fetch: (req) => {
    const u = new URL(req.url);
    const p = u.searchParams.get("__p");
    if (p !== null) {
      u.searchParams.delete("__p");
      u.pathname = "/api/" + p;
      req = new Request(u, req);
    }
    return api_default(req);
  }
};
export {
  vercel_entry_default as default
};
