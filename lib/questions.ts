import type { Question, Round } from "./types";

export const DEFAULT_TITLE = "Vánoční kvíz u Kolibů";

type Q = Omit<Question, "id">;
const choice = (text: string, options: string[], answer: string, note?: string, extra: Partial<Q> = {}): Q => ({ type: "choice", text, options, answer, note, ...extra });
const text = (t: string, answer: string, accept: string[] = [], note?: string, extra: Partial<Q> = {}): Q => ({ type: "text", text: t, answer, accept, note, ...extra });
/** Otázka, která jde hrát s možnostmi i jako psaná (přepínač před startem). `wrong` jsou tři špatné možnosti. */
const both = (t: string, answer: string, wrong: string[], accept: string[], note?: string, extra: Partial<Q> = {}): Q => ({ type: "choice", text: t, options: [answer, ...wrong], answer, accept, note, ...extra });
const bool = (t: string, yes: boolean, note?: string): Q => ({ type: "bool", text: t, answer: yes ? "ano" : "ne", note });
const near = (t: string, answer: string, unit: string, note?: string): Q => ({ type: "closest", text: t, answer, unit, note });

const seed: (Omit<Round, "questions" | "id"> & { id: string; questions: Q[] })[] = [
  {
    id: "doma", title: "Vánoce u nás doma", seconds: 40, enabled: true,
    intro: "Na rozehřátí české zvyky a tradice.",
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
    id: "svet", title: "Vánoce za hranicemi", seconds: 40, enabled: true,
    intro: "Vyrážíme na cesty. Víte, jak se slaví jinde ve světě?",
    questions: [
      both("Ve které zemi si lidé na Vánoce objednávají kyblík smaženého kuřete z KFC?", "Japonsko", ["Čína", "Jižní Korea", "Filipíny"], ["Japan"], "Zvyk odstartovala reklamní kampaň v 70. letech."),
      both("Která země každý rok daruje Londýnu strom na Trafalgarské náměstí?", "Norsko", ["Švédsko", "Finsko", "Dánsko"], ["Norway"], "Je to poděkování za pomoc za druhé světové války, chodí od roku 1947."),
      both("Které zemi patří Vánoční ostrov v Indickém oceánu?", "Austrálie", ["Velká Británie", "Indonésie", "Nový Zéland"], ["Australia"], "Jméno mu dal kapitán lodi, která kolem něj plula na Boží hod roku 1643."),
      both("Jak se jmenuje čarodějnice, která v Itálii nosí dětem dárky na Tři krále?", "Befana", ["Perchta", "Lucia", "Baba Jaga"], ["La Befana"]),
      both("Které obří zvíře ze slámy staví každý rok ve švédském městě Gävle?", "Kozel", ["Sob", "Medvěd", "Kůň"], ["Koza", "Kozla", "Vánoční kozel"], "Vandalové ho zapalují tak často, že se na jeho přežití uzavírají sázky."),
      both("Které německé město proslavila vánoční štóla?", "Drážďany", ["Norimberk", "Mnichov", "Lipsko"], ["Dresden"], "Každý rok tam pečou i obří štólu, kterou vezou městem na voze."),
      both("Ve které zemi nosí dárky třináct skřítků, kteří přicházejí jeden po druhém?", "Island", ["Norsko", "Irsko", "Estonsko"], ["Iceland"], "Jmenují se třeba Lžícolízač nebo Bouchač dveřmi."),
      both("Ve kterém finském městě na polárním kruhu má oficiální kancelář Santa Claus?", "Rovaniemi", ["Helsinky", "Oulu", "Tampere"], ["Laponsko", "Rovanijemi"]),
    ],
  },
  {
    id: "emoji", title: "Emoji kino", seconds: 40, enabled: true,
    intro: "Na plátně uvidíte obrázky. Který film nebo pohádka se za nimi schovává?",
    questions: [
      both("Která pohádka to je?", "Tři oříšky pro Popelku", ["Pyšná princezna", "Šíleně smutná princezna", "Princezna se zlatou hvězdou"], ["Popelka", "3 oříšky pro Popelku", "Tři oříšky"], "Premiéru měla v roce 1973.", { emoji: "3️⃣ 🌰 👠" }),
      both("Která pohádka to je?", "Mrazík", ["Sněhová královna", "Dařbuján a Pandrhola", "Princ Bajaja"], [], "Točilo se hlavně poblíž Moskvy a na poloostrově Kola.", { emoji: "🥶 👴 🌲" }),
      both("Který film to je?", "Sám doma", ["Grinch", "Polární expres", "Vánoční prázdniny"], ["Home Alone"], undefined, { emoji: "👦 🏠 😱" }),
      both("Která pohádka to je?", "S čerty nejsou žerty", ["Čert ví proč", "Dařbuján a Pandrhola", "Anděl Páně"], ["S čerty nejsou zerty"], undefined, { emoji: "😈 😈 🚫 😂" }),
      both("Který film to je?", "Ledové království", ["Doba ledová", "Na vlásku", "Grinch"], ["Frozen"], undefined, { emoji: "❄️ 👸 ⛄" }),
      both("Která pohádka to je?", "Byl jednou jeden král", ["Císařův pekař", "Pyšná princezna", "Šíleně smutná princezna"], ["Sůl nad zlato"], "Jan Werich si v ní zahrál krále a Vlasta Burian rádce Atakdále.", { emoji: "👑 🧂 ❤️" }),
      both("Který film to je?", "Pelíšky", ["Vesničko má středisková", "Na samotě u lesa", "Pupendo"], [], "Odehrává se v letech 1967 a 1968.", { emoji: "🛏️ 🛏️ 🥄 🎄" }),
      both("Která pohádka to je?", "Anděl Páně", ["Čert ví proč", "S čerty nejsou žerty", "Mrazík"], ["Anděl Páně 2"], undefined, { emoji: "😇 ☁️ 🍎" }),
    ],
  },
  {
    id: "melodie", title: "Poznej melodii", seconds: 45, enabled: true,
    intro: "Hraje hrací skříňka. Zpívat u stolu je dovoleno, napovídat vedlejšímu týmu ne.",
    questions: [
      choice("Jak se jmenuje tahle písnička?", ["Rolničky", "We Wish You a Merry Christmas", "O Tannenbaum", "Tichá noc"], "Rolničky", undefined, { audio: "jingle" }),
      choice("Která koleda to je?", ["Tichá noc", "Narodil se Kristus Pán", "Nesem vám noviny", "Půjdem spolu do Betléma"], "Tichá noc", "Poprvé zazněla v roce 1818 v rakouském Oberndorfu.", { audio: "silent" }),
      choice("Která koleda to je?", ["Narodil se Kristus Pán", "Tichá noc", "Štědrý večer nastal", "Veselé vánoční hody"], "Narodil se Kristus Pán", "Patří k nejstarším českým koledám, pochází z 15. století.", { audio: "narodil" }),
      choice("Která písnička to je?", ["We Wish You a Merry Christmas", "Jingle Bells", "Joy to the World", "Deck the Halls"], "We Wish You a Merry Christmas", undefined, { audio: "wish" }),
      choice("Která německá písnička to je?", ["O Tannenbaum", "Stille Nacht", "Kling, Glöckchen", "Leise rieselt der Schnee"], "O Tannenbaum", undefined, { audio: "tannenbaum" }),
      choice("O kterém českém světci zpívají Angličané tuhle koledu?", ["Svatý Václav", "Svatý Vojtěch", "Karel IV.", "Svatý Prokop"], "Svatý Václav", "Jmenuje se Good King Wenceslas, česky Dobrý král Václav.", { audio: "wenceslas" }),
      choice("Ze které země pochází melodie téhle koledy?", ["Z Ukrajiny", "Z Irska", "Ze Švédska", "Ze Španělska"], "Z Ukrajiny", "Je to Ščedryk Mykoly Leontovyče, svět ho zná jako Carol of the Bells.", { audio: "bells" }),
      choice("Jak se jmenuje tahle koleda?", ["Joy to the World", "Deck the Halls", "The First Noel", "O Holy Night"], "Joy to the World", undefined, { audio: "joy" }),
    ],
  },
  {
    id: "cajanovi", title: "Po stopách Čajanů", seconds: 45, enabled: true,
    intro: "Rodinné kolo podle rodokmenu. Čajanové, Holzerovi a Heroudkové, jak je zapsali v matrikách.",
    questions: [
      choice("Ze které valašské obce pocházejí Čajanové?", ["Velké Karlovice", "Rožnov pod Radhoštěm", "Frenštát pod Radhoštěm", "Vsetín"], "Velké Karlovice", "V matrikách jsou to tesaři, podruzi a pasekáři."),
      choice("V roce 1909 se ve Velkých Karlovicích ženil tesař Michal Čajan. Kolik let bylo nevěstě Anně Třetinové?", ["Sedmnáct", "Dvacet jedna", "Dvacet pět", "Třicet"], "Sedmnáct", "Tatínek musel se svatbou souhlasit před dvěma svědky. Nejspíš jsou to naši předkové, potvrzené to ale ještě není."),
      choice("František Kadlec ze Švábenic v roce 1869 povolil svatbu své dceři. Jak souhlas podepsal?", ["Třemi křížky", "Otiskem palce", "Voskovou pečetí", "Kresbou pluhu"], "Třemi křížky", "Psát neuměl. Dceři Marianně bylo dvacet a tehdy ještě nebyla plnoletá."),
      choice("František Heroudek byl ve Švábenicích čtvrtláník. Co to znamená?", ["Měl čtvrtinu lánu půdy", "Odváděl čtvrtinu úrody", "Byl čtvrtý syn v rodině", "Pracoval čtyři dny v týdnu"], "Měl čtvrtinu lánu půdy", "Jeho tchán František Kadlec byl podle svatebního zápisu pololáník, měl tedy půl lánu."),
      choice("Alois Heroudek byl ze Švábenic, ale v roce 1905 se ženil jinde. Kde?", ["V Paskově u Ostravy", "Ve Vídni", "V Olomouci", "V Kroměříži"], "V Paskově u Ostravy", "Pracoval tam jako dělník. Vzal si Terezii Klimundovou, dceru horníka."),
      choice("Karel Holzer si v lednu 1940 vzal Ludmilu Heroudkovou. Čím se tehdy živil?", ["Byl řeznický dělník", "Byl kovář", "Byl listonoš", "Byl mlynář"], "Byl řeznický dělník", "Pracoval ve Vyškově, narodil se v Moravských Prusích."),
      choice("Karlův tatínek Antonín Holzer je v matrice zapsaný jako výměnkář. Kdo to byl?", ["Hospodář, který už předal statek", "Majitel směnárny", "Obchodník s koňmi", "Podomní prodavač"], "Hospodář, který už předal statek", "Na výměnku dožíval u mladých, kteří hospodářství převzali."),
      near("Ve kterém roce se narodila Terezie Klimundová, maminka Ludmily Heroudkové?", "1879", "", "Přišla na svět 30. dubna v Moravské Ostravě a ještě ten den ji pokřtili."),
    ],
  },
  {
    id: "kdo", title: "Kdo to napsal?", seconds: 30, enabled: false, generated: true,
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
    id: "rok2026", title: "Co přinesl rok 2026", seconds: 40, enabled: true,
    intro: "Kdo sledoval zprávy a sport, má teď výhodu.",
    questions: [
      both("Kdo se v roce 2026 stal mistrem světa ve fotbale?", "Španělsko", ["Argentina", "Francie", "Brazílie"], ["Španělé", "Spain"], "Ve finále porazili Argentinu 1:0 po prodloužení."),
      choice("Ve kterém sportu získal Metoděj Jílek olympijské zlato?", ["Rychlobruslení", "Biatlon", "Snowboarding", "Skoky na lyžích"], "Rychlobruslení", "Vyhrál desítku a na pětce přidal stříbro."),
      both("Která země v roce 2026 vyhrála Eurovizi, poprvé v historii?", "Bulharsko", ["Malta", "Kypr", "Albánie"], ["Bulgaria"], "Zpěvačka Dara uspěla ve Vídni s písničkou Bangaranga."),
      both("Těžba které suroviny v Česku v únoru 2026 po bezmála 250 letech skončila?", "Černé uhlí", ["Hnědé uhlí", "Uran", "Železná ruda"], ["Černého uhlí", "Uhlí"], "Poslední vozík vyjel 4. února z Dolu ČSM ve Stonavě."),
      choice("Kdo vyhrál mistrovství světa v hokeji 2026?", ["Finsko", "Švýcarsko", "Kanada", "Norsko"], "Finsko", "Ve finále v Curychu porazili domácí Švýcary 1:0 v prodloužení. Norové brali bronz, svou první medaili."),
      choice("Kolik lidí obletělo v dubnu 2026 Měsíc v misi Artemis II?", ["Čtyři", "Dva", "Tři", "Šest"], "Čtyři", "Wiseman, Glover, Kochová a Kanaďan Hansen. Byli to první lidé u Měsíce po víc než padesáti letech."),
      choice("Ve kterém sportu vyhrála olympijské zlato Zuzana Maděrová?", ["Snowboarding", "Alpské lyžování", "Biatlon", "Krasobruslení"], "Snowboarding", "Paralelní obří slalom, první česká medaile na hrách."),
      choice("Kolik medailí přivezli Češi ze zimní olympiády v Miláně a Cortině?", ["Pět", "Tři", "Osm", "Jedenáct"], "Pět", "Dvě zlaté, dvě stříbrné a jednu bronzovou."),
    ],
  },
  {
    id: "rodina", title: "Vaše vlastní otázky", seconds: 45, enabled: false,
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
