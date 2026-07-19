/**
 * Static, factual World Cup historical reference data for the "Historical
 * Records" and "Player Spotlight / Legends" scenes. No live data — pure seed.
 */

export interface TitleCount {
  team: string;
  code: string;
  iso2: string;
  titles: number;
  years: number[];
}

export const MOST_TITLES: TitleCount[] = [
  { team: "Brazil", code: "BRA", iso2: "br", titles: 5, years: [1958, 1962, 1970, 1994, 2002] },
  { team: "Germany", code: "GER", iso2: "de", titles: 4, years: [1954, 1974, 1990, 2014] },
  { team: "Italy", code: "ITA", iso2: "it", titles: 4, years: [1934, 1938, 1982, 2006] },
  { team: "Argentina", code: "ARG", iso2: "ar", titles: 3, years: [1978, 1986, 2022] },
  { team: "France", code: "FRA", iso2: "fr", titles: 2, years: [1998, 2018] },
  { team: "Uruguay", code: "URU", iso2: "uy", titles: 2, years: [1930, 1950] },
  { team: "Spain", code: "ESP", iso2: "es", titles: 1, years: [2010] },
  { team: "England", code: "ENG", iso2: "gb-eng", titles: 1, years: [1966] },
];

export interface AllTimeScorer {
  name: string;
  team: string;
  iso2: string;
  goals: number;
  span: string;
}

export const ALL_TIME_SCORERS: AllTimeScorer[] = [
  { name: "Miroslav Klose", team: "Germany", iso2: "de", goals: 16, span: "2002–2014" },
  { name: "Ronaldo Nazário", team: "Brazil", iso2: "br", goals: 15, span: "1998–2006" },
  { name: "Lionel Messi", team: "Argentina", iso2: "ar", goals: 13, span: "2006–2022" },
  { name: "Gerd Müller", team: "Germany", iso2: "de", goals: 14, span: "1970–1974" },
  { name: "Just Fontaine", team: "France", iso2: "fr", goals: 13, span: "1958" },
  { name: "Pelé", team: "Brazil", iso2: "br", goals: 12, span: "1958–1970" },
  { name: "Kylian Mbappé", team: "France", iso2: "fr", goals: 12, span: "2018–2022" },
];

export interface FinalRecord {
  year: number;
  host: string;
  winner: string;
  winnerIso2: string;
  runnerUp: string;
  score: string;
  venue: string;
}

export const CLASSIC_FINALS: FinalRecord[] = [
  { year: 2022, host: "Qatar", winner: "Argentina", winnerIso2: "ar", runnerUp: "France", score: "3–3 (4–2 pen)", venue: "Lusail Stadium" },
  { year: 2018, host: "Russia", winner: "France", winnerIso2: "fr", runnerUp: "Croatia", score: "4–2", venue: "Luzhniki, Moscow" },
  { year: 2014, host: "Brazil", winner: "Germany", winnerIso2: "de", runnerUp: "Argentina", score: "1–0 (a.e.t.)", venue: "Maracanã, Rio" },
  { year: 2010, host: "South Africa", winner: "Spain", winnerIso2: "es", runnerUp: "Netherlands", score: "1–0 (a.e.t.)", venue: "Soccer City" },
  { year: 2006, host: "Germany", winner: "Italy", winnerIso2: "it", runnerUp: "France", score: "1–1 (5–3 pen)", venue: "Olympiastadion, Berlin" },
  { year: 2002, host: "Korea/Japan", winner: "Brazil", winnerIso2: "br", runnerUp: "Germany", score: "2–0", venue: "Yokohama" },
];

export interface Legend {
  name: string;
  team: string;
  iso2: string;
  note: string;
}

export const LEGENDS: Legend[] = [
  { name: "Pelé", team: "Brazil", iso2: "br", note: "Only player to win 3 World Cups" },
  { name: "Diego Maradona", team: "Argentina", iso2: "ar", note: "1986 — the greatest individual tournament" },
  { name: "Lionel Messi", team: "Argentina", iso2: "ar", note: "2022 champion, 2 Golden Balls" },
  { name: "Zinédine Zidane", team: "France", iso2: "fr", note: "1998 champion, 2006 Golden Ball" },
  { name: "Ronaldo Nazário", team: "Brazil", iso2: "br", note: "2002 Golden Boot, 15 WC goals" },
  { name: "Franz Beckenbauer", team: "Germany", iso2: "de", note: "Won it as captain and manager" },
];

export const DID_YOU_KNOW: string[] = [
  "The 2026 World Cup is the first with 48 teams and 104 matches.",
  "It is hosted across three nations: USA, Canada and Mexico.",
  "Estadio Azteca becomes the first stadium to host matches at three different World Cups.",
  "Brazil is the only nation to appear at every World Cup finals.",
  "The Golden Boot is awarded to the tournament's top scorer.",
  "The final will be played at New York New Jersey Stadium on July 19, 2026.",
];
