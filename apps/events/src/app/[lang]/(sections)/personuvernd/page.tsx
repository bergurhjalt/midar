import type { Metadata } from "next";
import { Container, PageTitle } from "@/components/ui";
import { toLang, type Lang } from "@/lib/i18n";
import { alternates } from "@/lib/seo";
import { forLang, say } from "@/lib/say";

export const revalidate = 86400;

type Props = { params: Promise<{ lang: string }> };

/** Marks a statement the code cannot confirm. Kept visible until the owner confirms or corrects it. */
function Unconfirmed({ lang }: { lang: Lang }) {
  const label = { is: "ÓSTAÐFEST", en: "UNCONFIRMED", de: "NICHT BESTÄTIGT", fr: "NON CONFIRMÉ", es: "SIN CONFIRMAR", it: "NON CONFERMATO", pl: "NIEPOTWIERDZONE", zh: "未确认", ja: "未確認" }[lang];
  return <strong className="ml-1 rounded-xs bg-paper-3 px-1 text-xs font-semibold uppercase tracking-wide">{label}</strong>;
}

type Section = { h: string; body: Array<{ text: string; unconfirmed?: boolean }> };

/*
 * Written from the code alone (December 2026): cookies in server/device.ts, lib/saved-flag.ts and
 * proxy.ts; local storage in components/theme-toggle.tsx; stored data in packages/db/src/schema.ts;
 * email in server/email/provider.ts; requests to other sites in components/map. Anything the code
 * cannot show (who runs the site, hosting, retention by policy) is marked ÓSTAÐFEST.
 */
const COPY: Partial<Record<Lang, { title: string; intro: string; sections: Section[] }>> & { is: { title: string; intro: string; sections: Section[] }; en: { title: string; intro: string; sections: Section[] } } = {
  is: {
    title: "Persónuvernd",
    intro: "Hér stendur hvað vefurinn geymir og sendir, eins og kóðinn gerir það í dag. Það sem kóðinn getur ekki staðfest er merkt.",
    sections: [
      {
        h: "Ábyrgðaraðili",
        body: [{ text: "Hver rekur vefinn og hvernig á að hafa samband vegna persónuupplýsinga.", unconfirmed: true }],
      },
      {
        h: "Vafrakökur",
        body: [
          { text: "midar_device: handahófskennt auðkenni tækis. Verður til þegar þú vistar viðburð í fyrsta sinn. Aðeins þjónninn les hana (httpOnly). Gildir í tvö ár." },
          { text: "midar_saved: segir vefnum að sækja vistaða viðburði. Inniheldur aðeins gildið 1. Gildir í tvö ár." },
          { text: "Engar auglýsinga- eða mælingakökur. Þess vegna er enginn kökuborði." },
        ],
      },
      {
        h: "Geymt í vafranum",
        body: [{ text: "theme: ljóst eða dökkt útlit, þegar það er valið með hnappnum á vefnum. Fer aldrei til þjónsins." }],
      },
      {
        h: "Vistaðir viðburðir",
        body: [{ text: "Listinn er geymdur á þjóninum við auðkenni tækisins (midar_device), ekki við nafn eða netfang. Ef þú eyðir kökunni sér vefurinn listann ekki lengur." }],
      },
      {
        h: "Fréttabréf og að fylgja",
        body: [
          { text: "Þegar þú skráir þig geymum við netfangið, tungumál, svæði eða það sem þú fylgir, og hvenær þú staðfestir. Netfangið er aðeins notað fyrir þennan póst." },
          { text: "Hver póstur er skráður í póstdagbók vefsins (viðtakandi, efni, texti). Enginn póstþjónn er tengdur í kóðanum: póstur fer ekki út af þjóninum fyrr en hann verður tengdur." },
          { text: "Afskráning er í hverjum pósti og á síðunni Áskrift. Hvort og hvenær gögnum er eytt eftir afskráningu.", unconfirmed: true },
        ],
      },
      {
        h: "Innsendir viðburðir",
        body: [{ text: "Við geymum það sem þú skrifar í formið, netfangið (birtist ekki) og myndina ef þú sendir hana. Til að hindra ruslpóst er geymdur dulkóðaður lykill dagsins, ekki IP-tala." }],
      },
      {
        h: "Talning á áhuga",
        body: [
          { text: "Þegar viðburður er skoðaður, vistaður eða smellt er á miða er skráður dulkóðaður lykill dagsins (af auðkenni tækisins, eða af IP-tölu og vafra ef kakan er ekki til). Hrá IP-tala er ekki geymd og nýr dagur gefur nýjan lykil." },
          { text: "Þessum færslum er eytt eftir 30 daga." },
        ],
      },
      {
        h: "Talning á Kvöldið þitt",
        body: [
          { text: "Þegar kvöldplan er opnað, skipt er um stað, plani er deilt eða það sett í dagatal er skráður sami dulkóðaði lykill dagsins og við talningu á áhuga. Engin ný vafarakaka. Hrá IP-tala er ekki geymd." },
          { text: "Þessum færslum er eytt eftir 400 daga." },
        ],
      },
      {
        h: "Talning á veðri og norðurljósum",
        body: [
          { text: "Þegar veðurlínan eða norðurljósaborðinn sést, eða smellt er á dimman stað, er skráður sami dulkóðaði lykill dagsins. Engin ný vafarakaka. Staðsetning gestsins er ekki send á þjóninn: svæðið er það sem þú velur á síðunni." },
          { text: "Þessum færslum er eytt eftir 400 daga." },
        ],
      },
      {
        h: "Aðrir aðilar",
        body: [
          { text: "Kort: þegar þú opnar kort sækir vafrinn kortaflísar frá OpenStreetMap (tile.openstreetmap.org), sem sér þá IP-tölu þína." },
          { text: "Veðurspá og norðurljósaspá eru sóttar af þjóni miðar frá Veðurstofu Íslands, ekki af vafranum. NOAA er aðeins varaleið fyrir norðurljós." },
          { text: "Myndir af viðburðum eru geymdar í Vercel Blob og sóttar þaðan." },
          { text: "Miðar og borðapantanir opnast á vef söluaðilans, sem hefur sína eigin persónuverndarstefnu." },
          { text: "Hýsing vefsins og gagnagrunns.", unconfirmed: true },
          { text: "Leturgerðir eru hýstar á vefnum sjálfum, ekki sóttar til Google." },
        ],
      },
    ],
  },
  en: {
    title: "Privacy",
    intro: "What this site stores and sends, as the code does it today. Anything the code cannot confirm is marked.",
    sections: [
      {
        h: "Who is responsible",
        body: [{ text: "Who runs the site and how to get in touch about personal data.", unconfirmed: true }],
      },
      {
        h: "Cookies",
        body: [
          { text: "midar_device: a random device id. Created the first time you save an event. Only the server reads it (httpOnly). Lasts two years." },
          { text: "midar_saved: tells the site to load your saved events. Holds only the value 1. Lasts two years." },
          { text: "No advertising or tracking cookies, which is why there is no cookie banner." },
        ],
      },
      {
        h: "Stored in your browser",
        body: [{ text: "theme: light or dark, when chosen with the button on the site. Never sent to the server." }],
      },
      {
        h: "Saved events",
        body: [{ text: "The list is stored on the server against the device id (midar_device), not a name or email. If you delete the cookie, the site no longer sees the list." }],
      },
      {
        h: "Newsletter and follows",
        body: [
          { text: "When you sign up we store the address, language, region or what you follow, and when you confirmed. The address is only used for that email." },
          { text: "Every message is written to the site's mail log (recipient, subject, text). No mail service is connected in the code: nothing leaves the server until one is." },
          { text: "Every email has an unsubscribe link, and so does the Subscription page. Whether and when data is deleted after unsubscribing.", unconfirmed: true },
        ],
      },
      {
        h: "Submitted events",
        body: [{ text: "We store what you write in the form, your email (not published) and the image if you send one. Against spam, a keyed hash for the day is stored, not your IP address." }],
      },
      {
        h: "Counting interest",
        body: [
          { text: "When an event is viewed, saved or its ticket link clicked, a keyed hash for the day is recorded (of the device id, or of IP address and browser when there is no cookie). The raw IP is not stored and each day gives a new hash." },
          { text: "These records are deleted after 30 days." },
        ],
      },
      {
        h: "Counting Your evening",
        body: [
          { text: "When an evening plan is opened, a place is swapped, a plan is shared or added to a calendar, the same keyed hash for the day is stored as for interest counts. No new cookie. The raw IP is not stored." },
          { text: "These records are deleted after 400 days." },
        ],
      },
      {
        h: "Counting weather and northern lights",
        body: [
          { text: "When the weather line or the northern lights banner is shown, or a darker spot is clicked, the same keyed hash for the day is stored. No new cookie. The visitor location is not sent to the server: the area is the one chosen on the page." },
          { text: "These records are deleted after 400 days." },
        ],
      },
      {
        h: "Other parties",
        body: [
          { text: "Maps: when you open a map, your browser loads map tiles from OpenStreetMap (tile.openstreetmap.org), which sees your IP address." },
          { text: "The weather and aurora forecasts are fetched by the miðar server from the Icelandic Met Office, not by the browser. NOAA is only a fallback for aurora." },
          { text: "Event pictures are stored in and loaded from Vercel Blob." },
          { text: "Tickets and table bookings open on the seller's site, which has its own privacy policy." },
          { text: "Where the site and database are hosted.", unconfirmed: true },
          { text: "Fonts are served from this site, not loaded from Google." },
        ],
      },
    ],
  },
  de: {
    title: "Datenschutz",
    intro: "Was diese Seite speichert und sendet, so wie der Code es heute tut. Was der Code nicht bestätigen kann, ist markiert.",
    sections: [
      { h: "Wer verantwortlich ist", body: [{ text: "Wer die Seite betreibt und wie man wegen personenbezogener Daten Kontakt aufnimmt.", unconfirmed: true }] },
      { h: "Cookies", body: [{ text: "midar_device: eine zufällige Gerätekennung. Entsteht, wenn Sie zum ersten Mal eine Veranstaltung speichern. Nur der Server liest sie (httpOnly). Gilt zwei Jahre." }, { text: "midar_saved: sagt der Seite, gespeicherte Veranstaltungen zu laden. Enthält nur den Wert 1. Gilt zwei Jahre." }, { text: "Keine Werbe- oder Mess-Cookies, deshalb gibt es kein Cookie-Banner." }] },
      { h: "Im Browser gespeichert", body: [{ text: "theme: hell oder dunkel, wenn mit dem Knopf auf der Seite gewählt. Wird nie an den Server gesendet." }] },
      { h: "Gespeicherte Veranstaltungen", body: [{ text: "Die Liste liegt auf dem Server bei der Gerätekennung (midar_device), nicht bei einem Namen oder einer E-Mail. Wenn Sie das Cookie löschen, sieht die Seite die Liste nicht mehr." }] },
      { h: "Newsletter und Folgen", body: [{ text: "Bei der Anmeldung speichern wir Adresse, Sprache, Region oder das, dem Sie folgen, und wann Sie bestätigt haben. Die Adresse wird nur für diese E-Mail verwendet." }, { text: "Jede Nachricht steht im Mail-Protokoll der Seite (Empfänger, Betreff, Text). Im Code ist kein Maildienst verbunden: nichts verlässt den Server, bis einer verbunden ist." }, { text: "Jede E-Mail und die Seite Abo haben einen Abmeldelink. Ob und wann Daten nach der Abmeldung gelöscht werden.", unconfirmed: true }] },
      { h: "Eingesandte Veranstaltungen", body: [{ text: "Wir speichern, was Sie ins Formular schreiben, Ihre E-Mail (nicht veröffentlicht) und das Bild, falls Sie eines senden. Gegen Spam wird ein Schlüssel-Hash des Tages gespeichert, nicht Ihre IP-Adresse." }] },
      { h: "Interesse zählen", body: [{ text: "Wenn eine Veranstaltung angesehen, gespeichert oder ihr Kartenlink angeklickt wird, wird ein Schlüssel-Hash des Tages gespeichert (der Gerätekennung, oder von IP-Adresse und Browser ohne Cookie). Die rohe IP wird nicht gespeichert, und jeder Tag ergibt einen neuen Hash." }, { text: "Diese Einträge werden nach 30 Tagen gelöscht." }] },
      { h: "Ihr Abend zählen", body: [{ text: "Wenn ein Abendplan geöffnet, ein Ort getauscht, ein Plan geteilt oder in einen Kalender gelegt wird, wird derselbe Schlüssel-Hash des Tages gespeichert. Kein neues Cookie. Die rohe IP wird nicht gespeichert." }, { text: "Diese Einträge werden nach 400 Tagen gelöscht." }] },
      { h: "Wetter und Nordlicht zählen", body: [{ text: "Wenn die Wetterzeile oder das Nordlicht-Banner gezeigt oder ein dunklerer Ort angeklickt wird, wird derselbe Schlüssel-Hash des Tages gespeichert. Kein neues Cookie. Der Standort wird nicht an den Server gesendet: die Region ist die auf der Seite gewählte." }, { text: "Diese Einträge werden nach 400 Tagen gelöscht." }] },
      { h: "Andere Stellen", body: [{ text: "Karten: Wenn Sie eine Karte öffnen, lädt Ihr Browser Kartenkacheln von OpenStreetMap (tile.openstreetmap.org), das Ihre IP-Adresse sieht." }, { text: "Wetter- und Polarlichtprognosen holt der miðar-Server beim Isländischen Wetterdienst, nicht der Browser. NOAA ist nur eine Reserve für Polarlicht." }, { text: "Veranstaltungsbilder liegen in Vercel Blob und werden von dort geladen." }, { text: "Karten und Tischreservierungen öffnen auf der Seite des Anbieters, der eine eigene Datenschutzerklärung hat." }, { text: "Wo Seite und Datenbank gehostet werden.", unconfirmed: true }, { text: "Schriften kommen von dieser Seite, nicht von Google." }] },
    ],
  },
  fr: {
    title: "Confidentialité",
    intro: "Ce que ce site stocke et envoie, tel que le code le fait aujourd'hui. Ce que le code ne peut pas confirmer est marqué.",
    sections: [
      { h: "Qui est responsable", body: [{ text: "Qui gère le site et comment nous joindre au sujet des données personnelles.", unconfirmed: true }] },
      { h: "Cookies", body: [{ text: "midar_device : un identifiant d'appareil aléatoire. Créé la première fois que vous enregistrez un événement. Seul le serveur le lit (httpOnly). Valable deux ans." }, { text: "midar_saved : indique au site de charger vos événements enregistrés. Contient seulement la valeur 1. Valable deux ans." }, { text: "Aucun cookie de publicité ou de mesure, d'où l'absence de bandeau." }] },
      { h: "Stocké dans le navigateur", body: [{ text: "theme : clair ou sombre, choisi avec le bouton du site. Jamais envoyé au serveur." }] },
      { h: "Événements enregistrés", body: [{ text: "La liste est stockée sur le serveur avec l'identifiant d'appareil (midar_device), pas un nom ni un e-mail. Si vous supprimez le cookie, le site ne voit plus la liste." }] },
      { h: "Lettre et suivis", body: [{ text: "À l'inscription nous stockons l'adresse, la langue, la région ou ce que vous suivez, et la date de confirmation. L'adresse sert uniquement à cet e-mail." }, { text: "Chaque message est écrit dans le journal mail du site (destinataire, objet, texte). Aucun service mail n'est branché dans le code : rien ne quitte le serveur tant qu'il n'y en a pas." }, { text: "Chaque e-mail et la page Abonnement ont un lien de désinscription. Si et quand les données sont effacées après désinscription.", unconfirmed: true }] },
      { h: "Événements envoyés", body: [{ text: "Nous stockons ce que vous écrivez, votre e-mail (non publié) et l'image si vous en envoyez une. Contre le spam, un hash du jour est stocké, pas votre adresse IP." }] },
      { h: "Compter l'intérêt", body: [{ text: "Quand un événement est vu, enregistré ou que son lien billet est cliqué, un hash du jour est noté. L'IP brute n'est pas stockée." }, { text: "Ces traces sont effacées après 30 jours." }] },
      { h: "Compter Votre soirée", body: [{ text: "Quand un plan est ouvert, un lieu changé, un plan partagé ou ajouté à un calendrier, le même hash du jour est stocké. Pas de nouveau cookie. L'IP brute n'est pas stockée." }, { text: "Ces traces sont effacées après 400 jours." }] },
      { h: "Compter météo et aurores", body: [{ text: "Quand la ligne météo ou le bandeau aurore est montré, ou qu'un lieu plus sombre est cliqué, le même hash du jour est stocké. La position n'est pas envoyée au serveur." }, { text: "Ces traces sont effacées après 400 jours." }] },
      { h: "Autres parties", body: [{ text: "Cartes : votre navigateur charge les tuiles depuis OpenStreetMap, qui voit votre adresse IP." }, { text: "Les prévisions météo et aurore sont récupérées par le serveur miðar auprès de l'Institut météorologique islandais, pas par le navigateur." }, { text: "Les images d'événements sont stockées et chargées depuis Vercel Blob." }, { text: "Billets et réservations s'ouvrent sur le site du vendeur, qui a sa propre politique." }, { text: "Où le site et la base sont hébergés.", unconfirmed: true }, { text: "Les polices viennent de ce site, pas de Google." }] },
    ],
  },
  es: {
    title: "Privacidad",
    intro: "Lo que este sitio guarda y envía, tal como lo hace el código hoy. Lo que el código no puede confirmar está marcado.",
    sections: [
      { h: "Quién es responsable", body: [{ text: "Quién lleva el sitio y cómo contactar sobre datos personales.", unconfirmed: true }] },
      { h: "Cookies", body: [{ text: "midar_device: un identificador aleatorio del dispositivo. Se crea la primera vez que guardas un evento. Solo el servidor lo lee (httpOnly). Dura dos años." }, { text: "midar_saved: indica al sitio que cargue tus eventos guardados. Solo contiene el valor 1. Dura dos años." }, { text: "No hay cookies de publicidad ni de medición, por eso no hay aviso de cookies." }] },
      { h: "Guardado en el navegador", body: [{ text: "theme: claro u oscuro, si se elige con el botón del sitio. Nunca se envía al servidor." }] },
      { h: "Eventos guardados", body: [{ text: "La lista se guarda en el servidor junto al identificador del dispositivo (midar_device), no un nombre ni un correo. Si borras la cookie, el sitio ya no ve la lista." }] },
      { h: "Boletín y seguimientos", body: [{ text: "Al apuntarte guardamos el correo, el idioma, la zona o lo que sigues, y cuándo confirmaste. El correo solo se usa para ese mensaje." }, { text: "Cada mensaje queda en el registro de correo del sitio. No hay un servicio de correo conectado en el código: nada sale del servidor hasta que lo haya." }, { text: "Cada correo y la página Suscripción tienen un enlace para darse de baja. Si los datos se borran después, y cuándo.", unconfirmed: true }] },
      { h: "Eventos enviados", body: [{ text: "Guardamos lo que escribes, tu correo (no se publica) y la imagen si envías una. Contra el spam se guarda un hash del día, no tu IP." }] },
      { h: "Contar el interés", body: [{ text: "Cuando se ve o guarda un evento, o se pulsa su enlace de entradas, se anota un hash del día. La IP en bruto no se guarda." }, { text: "Estos registros se borran a los 30 días." }] },
      { h: "Contar Tu noche", body: [{ text: "Cuando se abre un plan, se cambia un sitio, se comparte o se añade al calendario, se guarda el mismo hash del día. No hay cookie nueva. La IP en bruto no se guarda." }, { text: "Estos registros se borran a los 400 días." }] },
      { h: "Contar el tiempo y las auroras", body: [{ text: "Cuando se muestra la línea del tiempo o el aviso de auroras, o se pulsa un sitio más oscuro, se guarda el mismo hash. La ubicación no se envía al servidor." }, { text: "Estos registros se borran a los 400 días." }] },
      { h: "Otras partes", body: [{ text: "Mapas: el navegador carga las teselas de OpenStreetMap, que ve tu IP." }, { text: "El servidor de miðar pide el tiempo y las auroras a la Oficina Meteorológica de Islandia, no el navegador." }, { text: "Las imágenes de eventos se guardan y cargan desde Vercel Blob." }, { text: "Entradas y reservas se abren en el sitio del vendedor, con su propia política." }, { text: "Dónde están alojados el sitio y la base de datos.", unconfirmed: true }, { text: "Las fuentes se sirven desde este sitio, no desde Google." }] },
    ],
  },
  it: {
    title: "Privacy",
    intro: "Cosa questo sito conserva e invia, come fa il codice oggi. Ciò che il codice non può confermare è segnalato.",
    sections: [
      { h: "Chi è responsabile", body: [{ text: "Chi gestisce il sito e come contattarci per i dati personali.", unconfirmed: true }] },
      { h: "Cookie", body: [{ text: "midar_device: un identificativo casuale del dispositivo. Nasce la prima volta che salvi un evento. Lo legge solo il server (httpOnly). Dura due anni." }, { text: "midar_saved: dice al sito di caricare gli eventi salvati. Contiene solo il valore 1. Dura due anni." }, { text: "Nessun cookie pubblicitario o di misura, per questo non c'è un banner." }] },
      { h: "Salvato nel browser", body: [{ text: "theme: chiaro o scuro, se scelto con il pulsante del sito. Non viene mai inviato al server." }] },
      { h: "Eventi salvati", body: [{ text: "L'elenco è sul server legato all'identificativo del dispositivo (midar_device), non a un nome o un'email. Se cancelli il cookie, il sito non vede più l'elenco." }] },
      { h: "Newsletter e follow", body: [{ text: "All'iscrizione salviamo indirizzo, lingua, zona o ciò che segui, e quando hai confermato. L'indirizzo serve solo a quella email." }, { text: "Ogni messaggio finisce nel registro email del sito. Nel codice non è collegato un servizio email: nulla lascia il server finché non lo sarà." }, { text: "Ogni email e la pagina Abbonamento hanno un link per disiscriversi. Se e quando i dati vengono cancellati dopo.", unconfirmed: true }] },
      { h: "Eventi inviati", body: [{ text: "Salviamo ciò che scrivi, la tua email (non pubblicata) e l'immagine se ne invii una. Contro lo spam si salva un hash del giorno, non il tuo IP." }] },
      { h: "Contare l'interesse", body: [{ text: "Quando un evento è visto, salvato o si clicca il link dei biglietti, si annota un hash del giorno. L'IP grezzo non viene salvato." }, { text: "Questi dati si cancellano dopo 30 giorni." }] },
      { h: "Contare La tua serata", body: [{ text: "Quando un piano viene aperto, un posto cambiato, un piano condiviso o aggiunto al calendario, si salva lo stesso hash del giorno. Nessun cookie nuovo. L'IP grezzo non viene salvato." }, { text: "Questi dati si cancellano dopo 400 giorni." }] },
      { h: "Contare meteo e aurore", body: [{ text: "Quando compare la riga meteo o il banner aurore, o si clicca un posto più buio, si salva lo stesso hash. La posizione non viene inviata al server." }, { text: "Questi dati si cancellano dopo 400 giorni." }] },
      { h: "Altre parti", body: [{ text: "Mappe: il browser carica le tessere da OpenStreetMap, che vede il tuo IP." }, { text: "Il server di miðar chiede meteo e aurore all'Istituto meteorologico islandese, non il browser." }, { text: "Le immagini degli eventi sono in Vercel Blob e vengono caricate da lì." }, { text: "Biglietti e prenotazioni si aprono sul sito del venditore, che ha una propria informativa." }, { text: "Dove sono ospitati sito e database.", unconfirmed: true }, { text: "I caratteri arrivano da questo sito, non da Google." }] },
    ],
  },
  pl: {
    title: "Prywatność",
    intro: "Co ta strona przechowuje i wysyła, tak jak robi to kod dzisiaj. To, czego kod nie może potwierdzić, jest oznaczone.",
    sections: [
      { h: "Kto odpowiada", body: [{ text: "Kto prowadzi stronę i jak się skontaktować w sprawie danych osobowych.", unconfirmed: true }] },
      { h: "Ciasteczka", body: [{ text: "midar_device: losowy identyfikator urządzenia. Powstaje przy pierwszym zapisaniu wydarzenia. Czyta go tylko serwer (httpOnly). Ważne dwa lata." }, { text: "midar_saved: mówi stronie, żeby wczytała zapisane wydarzenia. Zawiera tylko wartość 1. Ważne dwa lata." }, { text: "Brak ciasteczek reklamowych i pomiarowych, dlatego nie ma banera." }] },
      { h: "Zapisane w przeglądarce", body: [{ text: "theme: jasny albo ciemny wygląd, gdy wybierzesz go przyciskiem. Nigdy nie trafia na serwer." }] },
      { h: "Zapisane wydarzenia", body: [{ text: "Lista jest na serwerze przy identyfikatorze urządzenia (midar_device), nie przy nazwisku ani mailu. Po usunięciu ciasteczka strona listy nie widzi." }] },
      { h: "Newsletter i obserwowanie", body: [{ text: "Przy zapisie przechowujemy adres, język, region albo to, co obserwujesz, i kiedy potwierdziłeś. Adres służy tylko do tej poczty." }, { text: "Każda wiadomość trafia do dziennika poczty strony. W kodzie nie ma podłączonej usługi pocztowej: nic nie opuszcza serwera, dopóki jej nie będzie." }, { text: "Każdy mail i strona Subskrypcja mają link do wypisania. Czy i kiedy dane są usuwane po wypisaniu.", unconfirmed: true }] },
      { h: "Nadesłane wydarzenia", body: [{ text: "Przechowujemy to, co wpiszesz, mail (niepublikowany) i zdjęcie, jeśli je wyślesz. Przeciw spamowi zapisujemy skrót dnia, nie adres IP." }] },
      { h: "Liczenie zainteresowania", body: [{ text: "Gdy wydarzenie jest oglądane, zapisywane albo kliknięty jest link do biletów, zapisujemy skrót dnia. Surowy IP nie jest przechowywany." }, { text: "Te zapisy są usuwane po 30 dniach." }] },
      { h: "Liczenie Twojego wieczoru", body: [{ text: "Gdy plan jest otwierany, miejsce zmieniane, plan udostępniany albo dodawany do kalendarza, zapisujemy ten sam skrót dnia. Bez nowego ciasteczka. Surowy IP nie jest przechowywany." }, { text: "Te zapisy są usuwane po 400 dniach." }] },
      { h: "Liczenie pogody i zorzy", body: [{ text: "Gdy pokazuje się linia pogody albo baner zorzy, albo kliknięte jest ciemniejsze miejsce, zapisujemy ten sam skrót. Lokalizacja nie trafia na serwer." }, { text: "Te zapisy są usuwane po 400 dniach." }] },
      { h: "Inne strony", body: [{ text: "Mapy: przeglądarka pobiera kafelki z OpenStreetMap, który widzi Twój IP." }, { text: "Prognozę pogody i zorzy pobiera serwer miðar z Islandzkiego Instytutu Meteorologii, nie przeglądarka." }, { text: "Zdjęcia wydarzeń są w Vercel Blob i stamtąd się ładują." }, { text: "Bilety i rezerwacje otwierają się na stronie sprzedawcy, który ma własną politykę." }, { text: "Gdzie są utrzymywane strona i baza.", unconfirmed: true }, { text: "Czcionki pochodzą z tej strony, nie z Google." }] },
    ],
  },
  zh: {
    title: "隐私",
    intro: "本站按当前代码保存和发送的内容。代码无法确认的事项会标明。",
    sections: [
      { h: "谁负责", body: [{ text: "谁运营本站，以及如何就个人数据联系。", unconfirmed: true }] },
      { h: "Cookie", body: [{ text: "midar_device：随机设备编号。第一次保存活动时创建。只有服务器读取（httpOnly）。有效期两年。" }, { text: "midar_saved：告诉网站加载已保存的活动。只保存值 1。有效期两年。" }, { text: "没有广告或统计 Cookie，因此没有 Cookie 横幅。" }] },
      { h: "存在浏览器里", body: [{ text: "theme：浅色或深色，用网站上的按钮选择。从不发给服务器。" }] },
      { h: "已保存的活动", body: [{ text: "列表存在服务器上，对应设备编号（midar_device），不对应姓名或邮箱。删除 Cookie 后，网站就看不到这份列表。" }] },
      { h: "邮件和关注", body: [{ text: "订阅时我们保存邮箱、语言、地区或你关注的对象，以及确认时间。邮箱只用于这些邮件。" }, { text: "每封邮件写入本站邮件日志。代码里没有接入邮件服务：在接入之前，邮件不会离开服务器。" }, { text: "每封邮件和订阅页都有退订链接。退订后是否以及何时删除数据。", unconfirmed: true }] },
      { h: "提交的活动", body: [{ text: "我们保存你在表格里写的内容、邮箱（不公开），以及你上传的图片。为防垃圾提交，保存的是当天的密钥哈希，不是 IP。" }] },
      { h: "统计兴趣", body: [{ text: "查看、保存活动或点击购票链接时，会记录当天的密钥哈希。不保存原始 IP。" }, { text: "这些记录 30 天后删除。" }] },
      { h: "统计你的夜晚", body: [{ text: "打开夜晚计划、更换地点、分享或加入日历时，保存同样的当天哈希。不新增 Cookie。不保存原始 IP。" }, { text: "这些记录 400 天后删除。" }] },
      { h: "统计天气和极光", body: [{ text: "显示天气行或极光横幅，或点击更暗的地点时，保存同样的当天哈希。位置不会发给服务器。" }, { text: "这些记录 400 天后删除。" }] },
      { h: "其他方面", body: [{ text: "地图：浏览器从 OpenStreetMap 加载图块，对方会看到你的 IP。" }, { text: "天气和极光预报由 miðar 服务器向冰岛气象局获取，不是浏览器。" }, { text: "活动图片存放并从 Vercel Blob 加载。" }, { text: "门票和订位在卖方网站打开，对方有自己的隐私政策。" }, { text: "网站和数据库托管在哪里。", unconfirmed: true }, { text: "字体由本站提供，不从 Google 加载。" }] },
    ],
  },
  ja: {
    title: "プライバシー",
    intro: "このサイトが今のコードで保存し送信するもの。コードで確認できないことは印を付けています。",
    sections: [
      { h: "責任者", body: [{ text: "サイトの運営者と、個人データについての連絡方法。", unconfirmed: true }] },
      { h: "Cookie", body: [{ text: "midar_device: ランダムな端末 ID。初めてイベントを保存したときに作られます。サーバーだけが読みます（httpOnly）。2 年間有効。" }, { text: "midar_saved: 保存したイベントを読み込むようサイトに伝えます。値は 1 だけです。2 年間有効。" }, { text: "広告や計測の Cookie はないので、Cookie のバナーもありません。" }] },
      { h: "ブラウザに保存", body: [{ text: "theme: サイトのボタンで選んだ明るい表示か暗い表示。サーバーには送りません。" }] },
      { h: "保存したイベント", body: [{ text: "一覧はサーバー上で端末 ID（midar_device）に紐づき、名前やメールには紐づきません。Cookie を消すと、サイトは一覧を見られなくなります。" }] },
      { h: "メールとフォロー", body: [{ text: "登録時にアドレス、言語、地域またはフォロー対象、確認した時刻を保存します。アドレスはこのメールだけに使います。" }, { text: "各メールはサイトのメール記録に残ります。コードにメールサービスはつながっておらず、つながるまでサーバーの外へは出ません。" }, { text: "各メールと購読ページに配信停止のリンクがあります。停止後にデータを消すかどうか、いつ消すか。", unconfirmed: true }] },
      { h: "送られたイベント", body: [{ text: "フォームの内容、メール（公開しません）、送られた画像を保存します。迷惑投稿対策として、その日の鍵付きハッシュを保存し、IP は保存しません。" }] },
      { h: "関心の集計", body: [{ text: "イベントの閲覧、保存、チケットリンクのクリック時に、その日の鍵付きハッシュを記録します。生の IP は保存しません。" }, { text: "これらの記録は 30 日後に削除します。" }] },
      { h: "あなたの夜の集計", body: [{ text: "夜のプランを開く、場所を替える、共有する、カレンダーに入れるときに、同じその日のハッシュを保存します。新しい Cookie はありません。生の IP は保存しません。" }, { text: "これらの記録は 400 日後に削除します。" }] },
      { h: "天気とオーロラの集計", body: [{ text: "天気の行やオーロラの表示、より暗い場所のクリック時に、同じその日のハッシュを保存します。位置はサーバーに送りません。" }, { text: "これらの記録は 400 日後に削除します。" }] },
      { h: "その他", body: [{ text: "地図: ブラウザが OpenStreetMap から地図タイルを読み込み、相手は IP を見ます。" }, { text: "天気とオーロラの予報は、ブラウザではなく miðar のサーバーがアイスランド気象局から取得します。" }, { text: "イベント画像は Vercel Blob に保存され、そこから読み込まれます。" }, { text: "チケットと席の予約は販売者のサイトで開き、そこには独自の方針があります。" }, { text: "サイトとデータベースの置き場所。", unconfirmed: true }, { text: "フォントはこのサイトから配信し、Google からは読み込みません。" }] },
    ],
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = toLang((await params).lang);
  return { title: say(lang, "Persónuvernd á miðar: hvaða gögn við geymum hér", "Privacy on miðar: what we store and why we store it"), description: forLang(lang, COPY).intro, alternates: alternates("/personuvernd", lang) };
}

export default async function PrivacyPage({ params }: Props) {
  const lang = toLang((await params).lang);
  const c = forLang(lang, COPY);
  return (
    <Container className="max-w-[65ch]">
      <PageTitle sub={c.intro}>{c.title}</PageTitle>
      {c.sections.map((sec, i) => (
        <section key={sec.h} aria-labelledby={`p-${i}`} className="mt-8">
          <h2 id={`p-${i}`} className="plakat border-b-2 border-ink pb-2 text-2xl">
            {sec.h}
          </h2>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 leading-relaxed">
            {sec.body.map((b) => (
              <li key={b.text}>
                {b.text}
                {b.unconfirmed ? <Unconfirmed lang={lang} /> : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Container>
  );
}
