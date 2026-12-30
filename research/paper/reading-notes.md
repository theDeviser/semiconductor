# Reading notes for the Semiconductor paper (30 Dec 2026, 16:05 UTC)
Pages were read through a fetch tool that returns quotes and summaries, not by eye on the PDF. Numbers below came back from the paper's own text. Recheck any number used as a headline claim. "To confirm" = not seen on the page.

## Conducting systems and exhibits (human studies)
- Borchers, Lee, Samminger, Mühlhäuser, "A real-time audio/video system for interactive conducting" (Vienna, House of Music). https://hci.rwth-aachen.de/borchers/publications/mmsj2003/borchers-orchestra-acm-mmsj.pdf . Venue/year/DOI to confirm (Springer listing 10.1007/s00530-003-0119-y turned up in search, not opened). 30 random users, 9 to 67, observed then interviewed. Avg 2.4 pieces, 5.9 min. 97% managed basic gestures; 93% noticed tempo control, 77% volume, 37% section emphasis; 60% finished a piece without errors, 27% first try; 93% rated it a top three exhibit there. Orchestra complained while people were still learning, so safety zones were added at start and end. Signs often unread, so one sentence went into the idle loop. Follows gradually, not at once.
- Lee, Marrin Nakra, Borchers, "You're The Conductor" (Boston Children's Museum, opened June 2003). https://hci.rwth-aachen.de/publications/lee2004a.pdf . Venue/year to confirm. 66 users in one hour; avg 33 s (5 s to 2 min); 8% had trouble; 98% worked out that they controlled the orchestra; complaining orchestra judged frustrating for children; many enjoyed driving it as fast or slow as possible.
- Lee, Wolf, Borchers, CHI 2005, "Improving orchestral conducting systems in public spaces". https://hci.rwth-aachen.de/publications/lee2005a.pdf . 23 volunteers (6 conductors, 17 not). Beat ahead of the music: conductors 152 ms, others 52 ms. Non-conductors vary more (72 vs 47 ms). Some follow the rhythm, not the beat. "Fishing rod" metaphor made no significant difference.
- Lee, Grüll, Kiel, Borchers, NIME 2006, "conga". https://hci.rwth-aachen.de/publications/lee2006c.pdf . Preliminary, 5 + 3 users, ~30 s each, over 90% beats recognised.
- Lee et al., CHI 2006, iSymphony. https://hci.rwth-aachen.de/publications/lee2006b.pdf . System description, no user study.
- Marrin Nakra, Ivanov, Smaragdis, Ault, NIME 2009, UBS Virtual Maestro. https://www.mit.edu/~paris/pubs/nakra-nime09.pdf . Thousands of users, evidence anecdotal only.
- Edward Ly, Earlham College student paper, Kinect. https://portfolios.cs.earlham.edu/wp-content/uploads/2016/12/Paper.pdf . Year not on page. 97.8% beats detected, 5 of 32 runs mistake-free. IMPORTANT: apparently one conductor repeating one piece 32 times, not 32 people.
- Google page: https://experiments.withgoogle.com/semi-conductor . December 2018, built by Rupert Parry, Melissa Lu, Haylie Craig, Samantha Cordingley, Google Creative Lab Sydney; "no longer active".
- Not yet read: lag between conductor and ensemble, PMC7758255 (redirects to https://pmc.ncbi.nlm.nih.gov/articles/PMC7758255/); Luck & Toiviainen 2006 (10.1525/mp.2006.24.2.189).

## Agency
- Moore 2016, Front. Psychol., 10.3389/fpsyg.2016.01272 (review). Agency = feeling of control over actions and their consequences; predicted vs actual match; several weighted cues; automation reduced agency (Berberian 2012, as cited there).
- Limerick, Coyle, Moore 2014, Front. Hum. Neurosci. 8:643, 10.3389/fnhum.2014.00643 (review). Mild assistance kept agency, medium and high assistance lost it (Coyle 2012, as cited). Bears on helping mode vs strict tempo.
- Repp & Knoblich 2007, JEP:HPP 33, 469-482: ONLY the record seen, no abstract. Don't cite unless read.
- Fritz et al. 2013, PNAS 110(44):17784, 10.1073/pnas.1217252110. 61 analysed; exertion felt lower when movement made the music (53 of 61). Groups of three; enjoyment not measured.

## Moving in time
- Hurley, Martens, Janata 2014, JEP:HPP 40(4), 10.1037/a0037154. n=15 and 59. More instruments and staggered entrances: more groove; staggered: more enjoyment and movement.
- Janata, Tomic, Haberman 2012: file unreadable (zenodo). Try https://typeset.io/pdf/sensorimotor-coupling-in-music-and-the-psychology-of-the-5cs2hq6vjr.pdf or PubMed 21767048 (abstract alone, mark it).
- Maes 2016, Front. Psychol. 7:308, 10.3389/fpsyg.2016.00308 (review): prediction links moving and hearing. Says little on agency or pleasure, so don't lean on it for those.

## Being watched
- Carlson, Burger, Toiviainen 2018, Music & Science, 10.1177/2059204318807846. Alone then in pairs; hands moved more in pairs, whole body no clear difference. Abstract says 54 participants, methods 52. This cuts AGAINST "people shrink when others are there".
- Liu et al. 2023, Sci. Rep. 13:17382, 10.1038/s41598-023-44730-2. Dance students (184 stage, 77 online). Public self-consciousness negatively, private positively linked with flow on stage. Cross-sectional.
- Müller et al. CHI 2012, Looking Glass, https://www.medien.ifi.lmu.de/pubdb/publications/pub/mueller2012chi/mueller2012chi.pdf . 502 sessions. Mirror image and silhouette tell people it reacts, faster than an abstract figure; onlookers draw others in.
- Not useful: Woolhouse 2016 (memory for fellow dancers).

## View, practice, choice
- Gorisse et al. 2017, Front. Robot. AI, 10.3389/frobt.2017.00033. First person: ownership, precision. Third: space awareness. Agency and presence: no significant difference. VR, not a webcam. Participant count to confirm.
- Andersen et al. CHI 2012, tutorials, https://grail.cs.washington.edu/projects/game-abtesting/chi2012/chi2012.pdf . Over 45,000 players, 3 games. Tutorials helped only the most complex (29% longer play); no gain in two simpler ones.
- Scheibehenne, Greifeneder, Todd 2010, J. Consumer Res. 37(3), 10.1086/651235. 50 experiments, N=5,036, mean choice overload effect near zero (0.02), large spread; more likely without prior preferences. So "free choice slows people" is not a safe assumption.

## AI agents as stand-ins
- Lu et al. 2025, UXAgent, arXiv 2504.09407 (preprint). 16 UX researchers; praised it, mostly disagreed that agents could replace people.
- Kapania et al. 2024, arXiv 2409.19430. 19 qualitative researchers; lack of concreteness, unclear whose view, consent.
- Kuric, Demcak, Krajcovic 2026, arXiv 2605.18302 (preprint; authors linked to a UX testing company). n=3,431 in 12 first click tests; click patterns differed from people in 53% of tasks, less varied, positivity bias; personas and reasoning added believability, not accuracy.
- Seshadri et al. 2026, arXiv 2601.17087 (preprint). Simulated users unreliable stand-ins; worse for some groups, Indian English speakers included.
- Shanahan, McDonell, Reynolds 2023, arXiv 2305.16367. Read first-person talk by a chatbot as role-play, not a report of an inner state.

## Still to find
Validated scales for the human protocol (sense of agency, engagement, enjoyment); sample size for small usability tests; self-consciousness while moving when watched; first-time audiences and familiar music.
