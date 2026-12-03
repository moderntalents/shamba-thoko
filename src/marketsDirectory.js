// Kenya agricultural markets directory, organised by county -- approved Stores "Markets" section (2026-12-04).
//
// Source: the market-name list supplied directly by the project owner (25 counties with named markets),
// reproduced here verbatim -- no market name, spelling or grouping below was invented or altered. Per the
// owner's own note on that list: "This is a starter directory of market names, not a verified exhaustive list
// of all markets in Kenya. Verify additional markets and their locations before publishing." That note is
// surfaced in the UI itself (see the Markets view in src/main.js), not just here in a comment.
//
// The remaining 22 of Kenya's 47 counties (every county in src/data.js's COUNTIES array not covered by the
// owner's list) are included below with an empty market array, so all 47 counties appear in the county
// selector as instructed -- but with no fabricated market names under them. The UI shows an honest "No
// markets listed yet for this county" message for these, rather than guessing.
//
// Each market's only known "location" is the county itself (the source list gives no street/ward-level detail)
// -- the UI presents it as such ("<County> County"), never implying a more precise address than was given.

export const MARKETS_SOURCE_NOTE = "This is a starter directory of market names, not a verified exhaustive list of all markets in Kenya. Verify additional markets and their locations before publishing.";

export const MARKET_DIRECTORY = {
  'Nairobi': ['Wakulima Market (Marikiti)', 'Gikomba Market', 'City Market', 'Muthurwa Market', 'Dagoretti Market', 'Githurai Market', 'Kangemi Market'],
  'Kiambu': ['Ruiru Market', 'Thika Market', 'Juja Market', 'Wangige Market', 'Githunguri Market', 'Limuru Market', 'Karuri Market'],
  'Nakuru': ['Nakuru Wakulima Market', 'Nakuru Top Market', 'Molo Market', 'Naivasha Market'],
  'Mombasa': ['Kongowea Market', 'Mackinnon Market', 'Mwembe Tayari Market'],
  'Kisumu': ['Kibuye Market', 'Jubilee Market', 'Ahero Market'],
  'Kisii': ['Daraja Mbili Market', 'Kisii Main Market'],
  'Kirinyaga': ['Kagio Market', 'Kerugoya Market', "Wang'uru Market", 'Kutus Market', 'Kagumo Market'],
  'Nyeri': ['Karatina Market', 'Nyeri Open Air Market', 'Othaya Market'],
  'Meru': ['Gakoromone Market', 'Makutano Market', 'Nkubu Market'],
  'Laikipia': ['Nanyuki Market', 'Nyahururu Market', 'Rumuruti Market'],
  'Uasin Gishu': ['Eldoret Municipal Market', 'Huruma Market', 'Kesses Market'],
  'Trans-Nzoia': ['Kitale Market', 'Kiminini Market'],
  'Kakamega': ['Kakamega Municipal Market', 'Mumias Market'],
  'Bungoma': ['Bungoma Municipal Market', 'Chwele Market', 'Webuye Market'],
  'Busia': ['Busia Market', 'Malaba Market', 'Nambale Market'],
  'Kajiado': ['Kiserian Market', 'Ngong Market', 'Namanga Market', 'Il Bissil Market'],
  'Machakos': ['Machakos Market', 'Matuu Market', 'Athi River Market'],
  'Kitui': ['Kalundu Market', 'Kitui Main Market', 'Mwingi Market'],
  'Siaya': ['Siaya Market', 'Bondo Market', 'Aram Market'],
  'Kilifi': ['Kilifi Market', 'Mtwapa Market', 'Malindi Market'],
  'Taita-Taveta': ['Voi Market', 'Taveta Market', 'Mwatate Market'],
  'Lamu': ['Lamu Market', 'Mpeketoni Market'],
  'Embu': ['Embu Market', 'Runyenjes Market', 'Siakago Market'],
  'Kericho': ['Kericho Main Market', 'Litein Market', 'Londiani Market'],
  'Baringo': ['Kabarnet Market', 'Eldama Ravine Market', 'Marigat Market'],
  // The remaining 22 counties -- no markets supplied yet; kept as empty lists (not omitted) so every one of
  // Kenya's 47 counties still appears in the selector, per instruction, without inventing names for them.
  'Bomet': [],
  'Elgeyo-Marakwet': [],
  'Garissa': [],
  'Homa Bay': [],
  'Isiolo': [],
  'Kwale': [],
  'Makueni': [],
  'Mandera': [],
  'Marsabit': [],
  'Migori': [],
  "Murang'a": [],
  'Nandi': [],
  'Narok': [],
  'Nyamira': [],
  'Nyandarua': [],
  'Samburu': [],
  'Tana River': [],
  'Tharaka-Nithi': [],
  'Turkana': [],
  'Vihiga': [],
  'Wajir': [],
  'West Pokot': [],
};
