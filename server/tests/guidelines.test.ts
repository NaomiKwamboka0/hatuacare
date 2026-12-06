// The live site's Advisor answers clinical questions only from approved Kenyan guidance.
// Same question set as tests/smoke/test_01_grounded_advisor.py, so the Python and TypeScript copies agree.
import { test } from "node:test"
import assert from "node:assert/strict"
import evalSet from "../../evals/advisor_eval.json"
import data from "../../hatuacare/data/guidelines.json"
import * as g from "../lib/guidelines"
import * as advisor from "../lib/advisor"

type Case = { id: string; q: string; clinical: boolean; expect?: string[]; refuse?: boolean }
const CASES = evalSet.cases as Case[]
const POLICY = data.policy.map((id) => (data.sources as Record<string, { url: string }>)[id].url)

const fake = (cites: string[]) => async () =>
  JSON.stringify({ type: "answer", steps: ["read the card"], answer: "From the protocol.", check: "", confidence: "medium", used: [], cites })

for (const c of CASES) {
  test(`${c.id}: retrieval and clinical flag`, () => {
    const ids = g.retrieve(c.q).map((x) => x.id)
    assert.equal(g.isClinical(c.q), c.clinical)
    if (c.expect) assert.ok(ids.some((i) => c.expect!.includes(i)), `no expected card in ${ids}`)
    if (c.refuse) assert.deepEqual(ids, [])
  })

  test(`${c.id}: answer has links, or refuses`, async () => {
    const found = new Set(g.retrieve(c.q).map((x) => x.id))
    const cites = (c.expect || []).filter((i) => found.has(i)).slice(0, 1)
    const got = (await advisor.ask([{ role: "user", content: c.q }], true, "", fake(cites))) as Record<string, any>
    assert.equal(got.type, "answer")
    assert.deepEqual(got.policy.map((p: { url: string }) => p.url), POLICY)
    if (c.refuse) { assert.equal(got.grounded, false); assert.equal(got.answer, g.NOT_FOUND) }
    else if (c.expect) {
      assert.equal(got.grounded, true)
      for (const s of got.sources) assert.ok(s.url.startsWith("https://") && s.page)
    }
  })
}

test("the guard drops made-up cards and cards it wasn't given", () => {
  const given = g.retrieve("Heavy bleeding after delivery, what are the first steps?")
  for (const bad of [[], ["who-2019"], ["bop-fhr"]]) assert.equal((g.guard({ type: "answer", cites: bad }, given, true) as any).grounded, false)
})

test("a clinical answer that cites nothing is replaced", async () => {
  const got = (await advisor.ask([{ role: "user", content: "Heavy bleeding after delivery, what are the first steps?" }], true, "", fake([]))) as any
  assert.equal(got.answer, g.NOT_FOUND)
})

test("Python and TypeScript tokenise and score the same way", async () => {
  // Spot values worked out by hatuacare/guidelines.py
  assert.deepEqual(g.retrieve("Knee reflex is gone on MgSO4, what is the antidote?").map((x) => [x.id, x.score]).slice(0, 1), [["bop-mgso4-watch", 13.398]])
  assert.deepEqual(g.tokens("Presha 160/110"), ["presha", "bp", "blood", "pressure", "160", "110"])
})
