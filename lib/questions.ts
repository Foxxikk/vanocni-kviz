import type { Question, Round } from "./types";

export const DEFAULT_TITLE = "Vánoční kvíz u Kolibů";

type Q = Omit<Question, "id">;
const choice = (text: string, options: string[], answer: string, note?: string, extra: Partial<Q> = {}): Q => ({ type: "choice", text, options, answer, note, ...extra });
const text = (t: string, answer: string, accept: string[] = [], note?: string, extra: Partial<Q> = {}): Q => ({ type: "text", text: t, answer, accept, note, ...extra });
const bool = (t: string, yes: boolean, note?: string): Q => ({ type: "bool", text: t, answer: yes ? "ano" : "ne", note });
const near = (t: string, answer: string, unit: string, note?: string): Q => ({ type: "closest", text: t, answer, unit, note });

const seed: (Omit<Round, "questions" | "id"> & { id: string; questions: Q[] })[] = [
  {
    id: "doma", title: "Vánoce u nás doma", seconds: 40, enabled: true,
    intro: "Na rozehřátí české zvyky. Vybíráte ze čtyř možností.",
    questions: [
      choice("Co podle tradice uvidí ten, kdo celý Štědrý den drží půst?", ["Zlaté prasátko", "Stříbrnou rybku", "Bílého jelena", "Perníkového koně"], "Zlaté prasátko"),
      choice("Rozkrojíte jablko napříč. Jaký tvar jádřince slibuje zdraví po celý rok?", ["Hvězda", "Křížek", "Kolečko", "Srdce"], "Hvězda", "Křížek naopak věštil nemoc, nebo ještě něco horšího."),
      choice("Dívka hodí střevíc přes hlavu a ten dopadne špičkou ke dveřím. Co to znamená?", ["Do roka se vdá", "Čeká ji bohatství", "Zůstane doma", "Přijede vzácná návštěva"], "Do roka se vdá"),
      choice("Kdo složil Českou mši vánoční, která začíná slovy „Hej mistře“?", ["Jakub Jan Ryba", "Bedřich Smetana", "Adam Michna z Otradovic", "Leoš Janáček"], "Jakub Jan Ryba", "Kantor z Rožmitálu ji napsal v roce 1796."),
      choice("Do kterého krušnohorského městečka posílají děti dopisy na Ježíškovu poštu?", ["Boží Dar", "Jáchymov", "Horní Blatná", "Abertamy"], "Boží Dar"),
      choice("Jak se jmenuje druhá adventní neděle?", ["Bronzová", "Stříbrná", "Železná", "Zlatá"], "Bronzová", "Pořadí je železná, bronzová, stříbrná a zlatá."),
      choice("Co se dává pod talíř nebo do peněženky, aby se rodiny držely peníze?", ["Šupina z kapra", "Skořápka z ořechu", "Jadérko z jablka", "Hřebíček"], "Šupina z kapra"),
      choice("Odkud se k nám dostal zvyk zdobit vánoční stromek?", ["Z Německa", "Z Itálie", "Z Ruska", "Z Anglie"], "Z Německa", "Jeden z prvních pražských stromků postavil v roce 1812 ředitel divadla Jan Karel Liebich v Libni."),
    ],
  },
  {
    id: "svet", title: "Vánoce za hranicemi", seconds: 50, enabled: true,
    intro: "Teď už bez nápovědy. Odpovědi píšete, na háčcích a čárkách nesejde.",
    questions: [
      text("Ve které zemi si lidé na Vánoce objednávají kyblík smaženého kuřete z KFC?", "Japonsko", ["Japan"], "Zvyk odstartovala reklamní kampaň v 70. letech."),
      text("Která země každý rok daruje Londýnu strom na Trafalgarské náměstí?", "Norsko", ["Norway"], "Je to poděkování za pomoc za druhé světové války, chodí od roku 1947."),
      text("Které zemi patří Vánoční ostrov v Indickém oceánu?", "Austrálie", ["Australia"], "Jméno mu dal kapitán lodi, která kolem něj plula na Boží hod roku 1643."),
      text("Jak se jmenuje čarodějnice, která v Itálii nosí dětem dárky na Tři krále?", "Befana", ["La Befana"]),
      text("Které obří zvíře ze slámy staví každý rok ve švédském městě Gävle?", "Kozel", ["Koza", "Kozla", "Vánoční kozel"], "Vandalové ho zapalují tak často, že se na jeho přežití uzavírají sázky."),
      text("Které německé město proslavila vánoční štóla?", "Drážďany", ["Dresden"], "Každý rok tam pečou i obří štólu, kterou vezou městem na voze."),
      text("Ve které zemi nosí dárky třináct skřítků, kteří přicházejí jeden po druhém?", "Island", ["Iceland"], "Jmenují se třeba Lžícolízač nebo Bouchač dveřmi."),
      text("Ve kterém finském městě na polárním kruhu má oficiální kancelář Santa Claus?", "Rovaniemi", ["Laponsko", "Rovanijemi"]),
    ],
  },
  {
    id: "emoji", title: "Emoji kino", seconds: 50, enabled: true,
    intro: "Na plátně uvidíte obrázky. Napište, který film nebo pohádka se za nimi schovává.",
    questions: [
      text("Která pohádka to je?", "Tři oříšky pro Popelku", ["Popelka", "3 oříšky pro Popelku", "Tři oříšky"], "Premiéru měla v roce 1973.", { emoji: "3️⃣ 🌰 👠" }),
      text("Která pohádka to je?", "Mrazík", [], "Točilo se hlavně poblíž Moskvy a na poloostrově Kola.", { emoji: "🥶 👴 🌲" }),
      text("Který film to je?", "Sám doma", ["Home Alone"], undefined, { emoji: "👦 🏠 😱" }),
      text("Která pohádka to je?", "S čerty nejsou žerty", ["S čerty nejsou zerty"], undefined, { emoji: "😈 😈 🚫 😂" }),
      text("Který film to je?", "Ledové království", ["Frozen"], undefined, { emoji: "❄️ 👸 ⛄" }),
      text("Která pohádka to je?", "Byl jednou jeden král", ["Sůl nad zlato"], "Jan Werich si v ní zahrál krále a Vlasta Burian rádce Atakdále.", { emoji: "👑 🧂 ❤️" }),
      text("Který film to je?", "Pelíšky", [], "Odehrává se v letech 1967 a 1968.", { emoji: "🛏️ 🛏️ 🥄 🎄" }),
      text("Která pohádka to je?", "Anděl Páně", ["Anděl Páně 2"], undefined, { emoji: "😇 ☁️ 🍎" }),
    ],
  },
  {
    id: "melodie", title: "Poznej melodii", seconds: 45, enabled: true,
    intro: "Hraje hrací skříňka. Zpívat u stolu je dovoleno, napovídat vedlejšímu týmu ne.",
    questions: [
      text("Jak se jmenuje tahle písnička?", "Rolničky", ["Jingle Bells", "Rolničky, rolničky"], undefined, { audio: "jingle" }),
      text("Která koleda to je?", "Tichá noc", ["Silent Night", "Stille Nacht", "Tichá noc, svatá noc"], "Poprvé zazněla v roce 1818 v rakouském Oberndorfu.", { audio: "silent" }),
      text("Která koleda to je?", "Narodil se Kristus Pán", ["Narodil se Kristus"], "Patří k nejstarším českým koledám, pochází z 15. století.", { audio: "narodil" }),
      text("Která písnička to je?", "We Wish You a Merry Christmas", ["We wish you", "Merry Christmas", "Přejeme vám veselé Vánoce"], undefined, { audio: "wish" }),
      text("Která německá písnička to je?", "O Tannenbaum", ["Ó Tannenbaum", "Tannenbaum", "Oh Tannenbaum", "Ó jedličko", "O Christmas Tree"], undefined, { audio: "tannenbaum" }),
      text("O kterém českém světci zpívají Angličané tuhle koledu?", "Svatý Václav", ["Václav", "sv. Václav", "Wenceslas", "kníže Václav"], "Jmenuje se Good King Wenceslas, česky Dobrý král Václav.", { audio: "wenceslas" }),
      choice("Ze které země pochází melodie téhle koledy?", ["Z Ukrajiny", "Z Irska", "Ze Švédska", "Ze Španělska"], "Z Ukrajiny", "Je to Ščedryk Mykoly Leontovyče, svět ho zná jako Carol of the Bells.", { audio: "bells" }),
      choice("Jak se jmenuje tahle koleda?", ["Joy to the World", "Deck the Halls", "The First Noel", "O Holy Night"], "Joy to the World", undefined, { audio: "joy" }),
    ],
  },
  {
    id: "kdo", title: "Kdo to napsal?", seconds: 30, enabled: true, generated: true,
    intro: "Před hrou jste něco prozradili telefonu. Teď hádejte, kdo z rodiny co napsal.",
    questions: [],
  },
  {
    id: "pravda", title: "Pravda, nebo lež", seconds: 25, enabled: true,
    intro: "Deset tvrzení v rychlém sledu. Stačí jedno klepnutí.",
    questions: [
      bool("Kapr nemá žaludek.", true, "Potravu tráví rovnou ve střevě."),
      bool("Na severní polokouli je Štědrý den nejkratším dnem v roce.", false, "Nejkratší je den zimního slunovratu, obvykle 21. nebo 22. prosince."),
      bool("Parohy mají i samice sobů.", true, "Sob je jediný jelenovitý druh, u kterého to tak je."),
      bool("Červený kabát Santa Clause vymyslela Coca-Cola.", false, "V červeném ho lidé kreslili už dávno předtím, reklama ho jen proslavila."),
      bool("V anglickém textu Jingle Bells se slovo Christmas vůbec neobjeví.", true, "Zpívá se tam jen o jízdě na saních."),
      bool("Vanilka je druh ořechu.", false, "Vanilkový lusk je plod orchideje."),
      bool("Vánoční hvězda, ta červená květina, pochází z Mexika.", true),
      bool("Sněhové vločky mají nejčastěji osm cípů.", false, "Šest. Dáno je to tím, jak se do sebe skládají molekuly vody."),
      bool("První komerční vánoční pohlednice vznikla v Anglii už v roce 1843.", true, "Nechal ji natisknout Henry Cole, protože nestíhal psát dopisy."),
      bool("Jmelí má vlastní kořeny v zemi.", false, "Je to poloparazit a roste přímo na větvích stromů."),
    ],
  },
  {
    id: "rok2026", title: "Co přinesl rok 2026", seconds: 50, enabled: true,
    intro: "Kdo sledoval zprávy a sport, má teď výhodu.",
    questions: [
      text("Kdo se v roce 2026 stal mistrem světa ve fotbale?", "Španělsko", ["Španělé", "Spain"], "Ve finále porazili Argentinu 1:0 po prodloužení."),
      choice("Ve kterém sportu získal Metoděj Jílek olympijské zlato?", ["Rychlobruslení", "Biatlon", "Snowboarding", "Skoky na lyžích"], "Rychlobruslení", "Vyhrál desítku a na pětce přidal stříbro."),
      text("Která země v roce 2026 vyhrála Eurovizi, poprvé v historii?", "Bulharsko", ["Bulgaria"], "Zpěvačka Dara uspěla ve Vídni s písničkou Bangaranga."),
      text("Těžba které suroviny v Česku v únoru 2026 po bezmála 250 letech skončila?", "Černé uhlí", ["Černého uhlí", "Uhlí"], "Poslední vozík vyjel 4. února z Dolu ČSM ve Stonavě."),
      choice("Kdo vyhrál mistrovství světa v hokeji 2026?", ["Finsko", "Švýcarsko", "Kanada", "Norsko"], "Finsko", "Ve finále v Curychu porazili domácí Švýcary 1:0 v prodloužení. Norové brali bronz, svou první medaili."),
      choice("Kolik lidí obletělo v dubnu 2026 Měsíc v misi Artemis II?", ["Čtyři", "Dva", "Tři", "Šest"], "Čtyři", "Wiseman, Glover, Kochová a Kanaďan Hansen. Byli to první lidé u Měsíce po víc než padesáti letech."),
      choice("Ve kterém sportu vyhrála olympijské zlato Zuzana Maděrová?", ["Snowboarding", "Alpské lyžování", "Biatlon", "Krasobruslení"], "Snowboarding", "Paralelní obří slalom, první česká medaile na hrách."),
      choice("Kolik medailí přivezli Češi ze zimní olympiády v Miláně a Cortině?", ["Pět", "Tři", "Osm", "Jedenáct"], "Pět", "Dvě zlaté, dvě stříbrné a jednu bronzovou."),
    ],
  },
  {
    id: "rodina", title: "Rodinné kolo", seconds: 45, enabled: false,
    intro: "Otázky, na které vám internet neodpoví.",
    questions: [
      near("Ve kterém roce se brali babička s dědou?", "", ""),
      text("Jak se jmenoval první pes nebo kočka v rodině?", ""),
      text("Kdo z rodiny je na téhle fotce?", ""),
      text("Kam jela rodina na první společnou dovolenou?", ""),
      text("Kdo z rodiny jako malý říkal „…“?", ""),
      near("Kolik let je dohromady všem u stolu?", "", "let"),
    ],
  },
  {
    id: "odhady", title: "Velké odhady", seconds: 60, enabled: true,
    intro: "Tipujete číslo. Nejbližší tým bere 3 body, druhý 2 a třetí 1.",
    questions: [
      near("Kolik kilometrů vzdušnou čarou je z Prahy do Betléma?", "2670", "km"),
      near("Kolik schodů vede na vyhlídku Petřínské rozhledny?", "299", "schodů"),
      near("Nejnižší teplotu v Česku naměřili v Litvínovicích v únoru 1929. Kolik stupňů pod nulou to bylo?", "42,2", "°C pod nulou"),
      near("Kolik dárků dohromady dostane ten, o kom se zpívá v anglické písni Dvanáct dní Vánoc?", "364", "dárků", "Každý den dostane znovu i všechno předchozí. Skoro jeden dárek na každý den v roce."),
      near("Kolik let bylo Macaulaymu Culkinovi, když měl v kinech premiéru film Sám doma?", "10", "let", "Narodil se v srpnu 1980, premiéra byla v listopadu 1990."),
    ],
  },
  {
    id: "rozstrel", title: "Rozstřel", seconds: 30, enabled: true, tiebreak: true,
    intro: "Rozhoduje jediný odhad. Kdo je blíž, vyhrává.",
    questions: [near("Kolik metrů nad mořem leží městečko Boží Dar?", "1028", "m n. m.", "Je to nejvýše položené město v Česku.")],
  },
];

/** Možnosti zamícháme podle pevného klíče, aby správná nebyla vždycky první. */
function shuffled(options: string[], seedText: string): string[] {
  let h = 7;
  for (const c of seedText) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const a = [...options];
  for (let i = a.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = (h >>> 8) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function defaultRounds(): Round[] {
  return seed.map((r) => ({
    ...r,
    questions: r.questions.map((q, i) => ({ ...q, id: `${r.id}-${i + 1}`, options: q.options && shuffled(q.options, q.text) })),
  }));
}
