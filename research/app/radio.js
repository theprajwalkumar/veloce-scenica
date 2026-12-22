// Self-hosted car radio: the station's own public stream, played by our <audio>
// element. No third-party frame, script or relay — the same URLs the Stream World
// Radio embeds pointed at on 2026-12-19. Streams move or go offline; edit the URL
// here and prev/next skips whatever fails to start.
// [station id, name, style (12 Pop · 13 Rock · 14 Chill · 15 DJ & dance), stream URL]
export const stations=[
  ['IN5','Bollywood Radio',12,'https://puma.streemlion.com:4130/stream'],
  ['IN8','Tamil FM',12,'https://centova.aarenworld.com/proxy/894tamilfm/stream'],
  ['PK6','City FM 89',12,'https://radio.cityfm89.com/stream'],
  ['US12','SmoothJazz',14,'https://smoothjazz.cdnstream1.com/2585_64.aac'],
  ['GB1','Capital',12,'https://media-ssl.musicradio.com/CapitalUK'],
  ['JP19','Japan City Pop',12,'https://play.streamafrica.net/japancitypop'],
  ['TW5','AsiaFM 亞太電台',12,'https://n13.rcs.revma.com/kydend74hv8uv'],
  ['CN43','C-Pop',12,'https://antares.dribbcast.com/proxy/cpop?mp=/s'],
  ['IT2','Café del Mar',14,'https://n13a-eu.rcs.revma.com/a2n83wxayk3vv'],
  ['KR14','K-Pop',12,'https://antares.dribbcast.com/proxy/kpop?mp=/s'],
  ['FR43','4U Classic Rock',13,'https://str4uice.streamakaci.com/4uclassicrock.mp3'],
  ['CA3','RdMix DJ',15,'https://cast1.torontocast.com:4560/stream'],
  ['PK20','FM 101 Islamabad',12,'https://whmsonic.radio.gov.pk:7008/stream'],
  ['GB3','Planet Rock',13,'https://stream-mz.hellorayo.co.uk/planetrock.aac?direct=true&aw_0_1st.playerid=BMUK_Airable&aw_0_1st.skey=6778249992'],
  ['US1','WREK Atlanta',0,'https://streaming.wrek.org/main/320kb.mp3'],
  ['JP18','J-Pop',12,'https://antares.dribbcast.com/proxy/jpop?mp=/s'],
  ['BR23','Rádio Rock',13,'https://ice.fabricahost.com.br/89fmcuritiba'],
  ['US4','CobysCountry',0,'https://streaming.live365.com/a13311']
]
