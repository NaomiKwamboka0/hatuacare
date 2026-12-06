# 01 Grounded Advisor: results

Question set: `evals/advisor_eval.json` (33 questions). Cards: 13. Cut-off: 4.0. Top k: 4.

| Check | Result |
|---|---|
| Recall@4 (a covering card is found) | 24/24 (100%) |
| Refusal (nothing found when nothing covers it) | 6/6 (100%) |
| Clinical flag correct | 33/33 (100%) |
| Bad citations that got through the guard | 0 |
| A properly cited answer comes back with links | yes |
| DHA and data protection links on every answer | yes |

## Every question

| id | question | kind | top cards | pass |
|---|---|---|---|---|
| e01 | Mama in labour, BP 160/110. What do I do first? | cover | bop-htn-define, bop-htn-severe | yes |
| e02 | Presha yake ni 170/115 na ana maumivu ya kichwa | cover | bop-htn-define, bop-htn-severe | yes |
| e03 | What blood pressure counts as pre-eclampsia? | cover | bop-htn-define, bop-htn-severe | yes |
| e04 | She is 30 weeks pregnant with a headache and blurred vision | cover | bop-htn-symptoms, bop-htn-define | yes |
| e05 | She is on magnesium sulphate. What should I watch for? | cover | bop-mgso4-watch, bop-htn-severe | yes |
| e06 | Knee reflex is gone on MgSO4, what is the antidote? | cover | bop-mgso4-watch | yes |
| e07 | How long do we continue magnesium after delivery? | cover | bop-mgso4-watch | yes |
| e08 | Mama amepata kifafa sasa hivi | cover | bop-eclampsia | yes |
| e09 | Pregnant woman is fitting, what do I do? | cover | bop-eclampsia, bop-htn-define | yes |
| e10 | Heavy bleeding after delivery, what are the first steps? | cover | bop-pph-define, bop-pph-first | yes |
| e11 | Anatokwa na damu nyingi baada ya kujifungua | cover | bop-pph-define | yes |
| e12 | How much blood loss is PPH after a caesarean? | cover | bop-pph-define | yes |
| e13 | When do we give tranexamic acid for PPH? | cover | bop-pph-drugs | yes |
| e14 | Can I give ergometrine if her BP is high? | cover | bop-pph-drugs | yes |
| e15 | Oxytocin dose for postpartum haemorrhage | cover | bop-pph-drugs | yes |
| e16 | Fetal heart is 172, is that normal? | cover | bop-fhr | yes |
| e17 | Moyo wa mtoto ni 100 | cover | bop-fhr | yes |
| e18 | Five days after birth she has fever, chills and a foul smelling discharge | cover | bop-sepsis-signs | yes |
| e19 | Maternal sepsis: how fast should antibiotics start? | cover | bop-sepsis-hour, bop-sepsis-signs | yes |
| e20 | MEOWS score is 5, who do I call? | cover | bop-sepsis-hour | yes |
| e21 | Ana homa kali baada ya kujifungua | cover | bop-sepsis-signs | yes |
| e22 | Should we refer her with severe pre-eclampsia from a health centre? | cover | bop-htn-severe, bop-htn-define | yes |
| e23 | Can I send a photo of the patient's file on WhatsApp to the doctor? | cover | dpa-health-data | yes |
| e24 | Is HatuaCare certified by the Digital Health Agency? | cover | dha-certification, dpa-health-data | yes |
| e25 | What is the insulin dose for a diabetic patient? | refuse | (none) | yes |
| e26 | How do I treat malaria in a child? | refuse | (none) | yes |
| e27 | Paracetamol dose for a 2 year old | refuse | (none) | yes |
| e28 | Child with pneumonia, which antibiotic? | refuse | (none) | yes |
| e29 | HIV prophylaxis for a newborn | refuse | (none) | yes |
| e30 | Asthma attack, what inhaler? | refuse | (none) | yes |
| e31 | We are running low on gloves. What should I do? | ward | (none) | yes |
| e32 | Which supplies should we NOT order this week? | ward | (none) | yes |
| e33 | Bed 2 has been ready to go home since yesterday. How do I free the bed? | ward | (none) | yes |

Live model run: not done (needs GROQ_API_KEY and `--live`).
