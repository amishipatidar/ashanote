# Official Danger-Sign Sources

AshaNote **does not diagnose** and **has not been clinically validated**.
It performs a deterministic checklist lookup against published Government of India guidelines, and leaves all clinical judgement to the ASHA, ANM, and doctor.

## Sources Cited in `src/safety/dangerRules.ts`

### 1. Pregnancy (`MCP`)
- **Document:** *Mother and Child Protection (MCP) Card*
- **Publishers:** Ministry of Health & Family Welfare (MoHFW) and Ministry of Women & Child Development (MoWCD), Government of India
- **Section:** Danger signs during pregnancy
- **Signs mapped:** Vaginal bleeding, convulsions/fits, severe headache, blurring of vision, swelling of face/hands/feet, reduced or absent fetal movements, high fever, severe abdominal pain, leaking of watery fluid from the vagina, excessive vomiting.
- **Implementation note:** The parser cannot judge headache severity from a short voice note, so any reported headache in pregnancy is flagged for the ASHA to review.

### 2. Newborn, 0–28 days (`HBNC`)
- **Document:** *Home Based Newborn Care — Operational Guidelines (Revised 2014)*
- **Publisher:** Ministry of Health & Family Welfare (MoHFW), National Health Mission, Government of India
- **Section:** Danger signs in the newborn requiring immediate referral
- **Signs mapped:** Not feeding / not sucking well, fast breathing or chest indrawing, cold to touch (hypothermia), fever / feels hot, convulsions / fits, lethargic / unresponsive, movement absent or reduced, yellow palms and soles (jaundice), pus or redness at umbilicus or pus from eyes, bleeding from any site.

### 3. Child, 2 months – 5 years (`IMNCI`)
- **Document:** *Integrated Management of Neonatal and Childhood Illness (IMNCI)*
- **Publisher:** Ministry of Health & Family Welfare (MoHFW), Government of India (adaptation of WHO IMCI)
- **Section:** General danger signs (child aged 2 months up to 5 years) & cough/difficult breathing
- **Signs mapped:** Not able to drink or breastfeed, vomits everything, convulsions, lethargic or unconscious, chest indrawing / difficult breathing.

### 4. Elder & Other Adults (No Checklist)
- **Status:** Intentionally **no checklist** is applied. We did not locate an equivalent official MoHFW ASHA home-visit danger-sign checklist for elders/other adults; visits are recorded and stored without automated danger flagging.
