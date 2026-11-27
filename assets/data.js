/* Real data taken from bonaireinternationalairport.com on 26 Nov 2026 (board for Fri 27 Nov 2026)
   and BIA's published Summer 2026 schedule image. In a live build this file is replaced by
   their FIDS feed, refreshed every minute. */
window.BIA = {
  airlines: {
    "3R": { name: "Divi Divi Air", short: "Divi Divi" },
    "7Z": { name: "Z Air", short: "Z Air" },
    "AA": { name: "American Airlines", short: "American" },
    "OR": { name: "TUI fly", short: "TUI" },
    "CD": { name: "Corendon", short: "Corendon" },
    "KL": { name: "KLM", short: "KLM" },
    "UA": { name: "United", short: "United" },
    "DL": { name: "Delta", short: "Delta" },
    "WM": { name: "Winair", short: "Winair" }
  },
  /* code: [city, lat, lon, approx minutes in the air from/to BON, regional?, page slug, not on current schedule?] */
  places: {
    CUR: ["Curaçao", 12.189, -68.960, 30, true, "curacao"],
    AUA: ["Aruba", 12.501, -70.015, 50, true, "aruba"],
    BAQ: ["Barranquilla", 10.889, -74.781, 80, true, "barranquilla", true],
    SXM: ["Sint Maarten", 18.041, -63.109, 105, true, "sint-maarten"],
    SDQ: ["Santo Domingo", 18.430, -69.669, 90, true, "santo-domingo"],
    MIA: ["Miami", 25.795, -80.290, 175, false, "miami"],
    ATL: ["Atlanta", 33.637, -84.428, 255, false, "atlanta"],
    EWR: ["New York Newark", 40.690, -74.174, 290, false, "newark"],
    IAH: ["Houston", 29.990, -95.337, 300, false, "houston"],
    YYZ: ["Toronto", 43.677, -79.630, 315, false, "toronto", true],
    AMS: ["Amsterdam", 52.310, 4.768, 570, false, "amsterdam"],
    MDE: ["Medellín", 6.164, -75.423, 100, true, null]
  },
  home: { code: "BON", lat: 12.131, lon: -68.268 },
  arrivals: [
    ["07:15", "7Z671", "CUR"], ["07:20", "3R206", "CUR"], ["09:00", "3R212", "CUR"],
    ["09:25", "7Z673", "CUR"], ["10:50", "3R214", "CUR"], ["12:25", "3R218", "CUR"],
    ["14:00", "7Z675", "CUR"], ["14:38", "AA1660", "MIA"], ["14:55", "3R224", "CUR"],
    ["15:25", "OR393", "AMS"], ["16:55", "3R226", "CUR"], ["17:10", "CD5999", "AMS"],
    ["17:30", "7Z679", "CUR"], ["17:30", "7Z677", "CUR"], ["18:25", "3R230", "CUR"],
    ["19:30", "7Z683", "CUR"], ["20:20", "3R232", "CUR"], ["20:20", "KL767", "AMS"]
  ],
  departures: [
    ["07:40", "3R207", "CUR"], ["07:45", "7Z672", "CUR"], ["09:15", "3R213", "CUR"],
    ["10:00", "7Z674", "CUR"], ["11:15", "3R215", "CUR"], ["12:45", "3R219", "CUR"],
    ["14:30", "7Z676", "CUR"], ["15:15", "3R225", "CUR"], ["15:41", "AA2497", "MIA"],
    ["16:35", "OR393", "AMS"], ["17:15", "3R227", "CUR"], ["18:00", "7Z680", "CUR"],
    ["18:25", "CD5999", "AMS"], ["18:45", "3R231", "CUR"], ["19:30", "7Z683", "AUA"],
    ["20:30", "7Z684", "CUR"], ["20:40", "3R233", "CUR"], ["21:40", "KL767", "AMS"]
  ],
  /* Summer 2026 schedule as BIA published it. Days: Mon..Sun */
  week: [
    { to: "Miami", airline: "American Airlines", days: [1,0,1,0,1,1,0] },
    { to: "Atlanta", airline: "Delta", days: [0,0,1,0,0,1,0] },
    { to: "New York Newark", airline: "United", days: [0,0,0,0,0,1,0], note: "No flights 9 Aug to 30 Oct" },
    { to: "Houston", airline: "United", days: [0,0,0,0,0,0,1], note: "Arrives on Saturdays" },
    { to: "Amsterdam", airline: "KLM", days: [1,1,1,1,1,1,1] },
    { to: "Amsterdam", airline: "TUI", days: [1,0,1,1,1,1,0], note: "Wed, Thu, Fri direct from AMS" },
    { to: "Amsterdam", airline: "Corendon", days: [0,1,0,0,0,0,1] },
    { to: "Santo Domingo SDQ", airline: "SKYhigh", days: [0,0,0,1,0,0,0] },
    { to: "Santo Domingo JBQ", airline: "Air Century", days: [0,0,1,0,0,0,0], note: "Ended 26 Aug" },
    { to: "Curaçao, Sint Maarten", airline: "Winair", days: [1,0,1,0,1,0,0], note: "Arrives Sun, Tue, Thu" },
    { to: "Curaçao, Aruba", airline: "Divi Divi Air", days: [1,1,1,1,1,1,1] },
    { to: "Curaçao, Aruba", airline: "Z Air", days: [1,1,1,1,1,1,1] }
  ]
};
