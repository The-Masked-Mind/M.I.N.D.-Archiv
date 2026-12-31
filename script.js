/* =========================================================
   M.I.N.D. ARCHIV \u2013 ZENTRALE STEUERUNG
========================================================= */

/* DATENBANK: Öffentliche Projektadresse von Supabase; nicht unüberlegt ändern. */
const SUPABASE_URL =
  "https://vyyysbwtzisvgigrkgkv.supabase.co";

/* DATENBANKSCHLÜSSEL: Publishable Key; niemals einen geheimen Service-Role-Key im Browser verwenden. */
const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_ubqmffcDeAtVfr__G1k0Fg_WGsXCcMK";


/* =========================================================
   SUPABASE-BENUTZER LADEN
========================================================= */

/* FUNKTION loadMindUserFromSupabase: Lädt den Benutzer anhand des Zugangscodes aus der URL. */
async function loadMindUserFromSupabase() {
  const parameters =
    new URLSearchParams(
      window.location.search
    );

  const accessCode =
    String(
      parameters.get("code") || ""
    ).trim();

  if (!accessCode) {
    console.warn(
      "M.I.N.D.: Kein Zugangscode in der URL."
    );

    return null;
  }

  const requestUrl =
    `${SUPABASE_URL}/rest/v1/mind_users` +
    `?access_code=eq.${encodeURIComponent(accessCode)}` +
    `&select=twitch_name,level,access_code`;

  try {
    const response =
      await fetch(requestUrl, {
        method: "GET",

        headers: {
          apikey:
            SUPABASE_PUBLISHABLE_KEY
        }
      });

    if (!response.ok) {
      const errorText =
        await response.text();

      console.error(
        "M.I.N.D.: Supabase-Abfrage fehlgeschlagen:",
        response.status,
        errorText
      );

      return null;
    }

    const users =
      await response.json();

    if (
      !Array.isArray(users) ||
      users.length === 0
    ) {
      console.warn(
        "M.I.N.D.: Kein Benutzer f\u00FCr diesen Code gefunden."
      );

      return null;
    }

    return users[0];

  } catch (error) {
    console.error(
      "M.I.N.D.: Verbindung zu Supabase fehlgeschlagen:",
      error
    );

    return null;
  }
}


/* =========================================================
   BESUCH IN SUPABASE PROTOKOLLIEREN
========================================================= */

/* FUNKTION recordMindVisit: Protokolliert den Besuch in Supabase. */
async function recordMindVisit(accessCode) {
  const normalizedCode =
    String(accessCode || "").trim();

  if (!normalizedCode) {
    return false;
  }

  const requestUrl =
    `${SUPABASE_URL}/rest/v1/rpc/record_mind_visit`;

  try {
    const response =
      await fetch(requestUrl, {
        method: "POST",

        headers: {
          apikey:
            SUPABASE_PUBLISHABLE_KEY,

          "Content-Type":
            "application/json"
        },

        body: JSON.stringify({
          p_access_code:
            normalizedCode
        })
      });

    if (!response.ok) {
      console.error(
        "M.I.N.D.: Besuch konnte nicht protokolliert werden:",
        response.status,
        await response.text()
      );

      return false;
    }

    console.log(
      "M.I.N.D.: Archivbesuch wurde protokolliert."
    );

    return true;

  } catch (error) {
    console.error(
      "M.I.N.D.: Fehler bei der Besuchsprotokollierung:",
      error
    );

    return false;
  }
}


/* =========================================================
   GLOBALER WARTUNGSMODUS
========================================================= */

/* FUNKTION loadMaintenanceStatus: Fragt den globalen Wartungsmodus ab. */
async function loadMaintenanceStatus() {
  const requestUrl =
    `${SUPABASE_URL}/rest/v1/mind_settings` +
    `?setting_key=eq.maintenance_mode` +
    `&select=enabled,message` +
    `&limit=1`;

  try {
    const response =
      await fetch(requestUrl, {
        method: "GET",

        headers: {
          apikey:
            SUPABASE_PUBLISHABLE_KEY
        }
      });

    if (!response.ok) {
      console.error(
        "M.I.N.D.: Wartungsstatus konnte nicht geladen werden:",
        response.status,
        await response.text()
      );

      return {
        enabled: false,
        message: ""
      };
    }

    const settings =
      await response.json();

    const setting =
      Array.isArray(settings)
        ? settings[0]
        : null;

    return {
      enabled:
        setting?.enabled === true,

      message:
        String(
          setting?.message ||
          "Das Archiv ist aufgrund von Wartungsarbeiten vor\u00FCbergehend nicht verf\u00FCgbar."
        )
    };

  } catch (error) {
    console.error(
      "M.I.N.D.: Verbindung zur Wartungssteuerung fehlgeschlagen:",
      error
    );

    /* Bei einem Verbindungsfehler bleibt das Archiv erreichbar. */
    return {
      enabled: false,
      message: ""
    };
  }
}


/* FUNKTION showMaintenanceScreen: Ersetzt die Seite durch die Wartungsanzeige. */
function showMaintenanceScreen(message) {
  document.body.dataset.maintenanceActive =
    "true";

  document.title =
    "M.I.N.D. \u2013 Systemwartung";

  const screen =
    document.createElement("main");

  screen.className =
    "maintenanceScreen";

  const panel =
    document.createElement("section");

  panel.className =
    "maintenancePanel";

  const code =
    document.createElement("div");

  code.className =
    "maintenanceCode";

  code.textContent =
    "M.I.N.D. // SYSTEMSTATUS";

  const title =
    document.createElement("h1");

  title.textContent =
    "SYSTEMWARTUNG";

  const status =
    document.createElement("div");

  status.className =
    "maintenanceStatus";

  status.innerHTML =
    '<span class="maintenanceDot"></span>' +
    '<span>ARCHIVZUGRIFF VOR\u00DCBERGEHEND GESPERRT</span>';

  const text =
    document.createElement("p");

  text.textContent =
    message;

  const footer =
    document.createElement("div");

  footer.className =
    "maintenanceFooter";

  footer.textContent =
    "VERBINDUNG ZUM ARCHIV WIRD WIEDERHERGESTELLT \u2026";

  panel.append(
    code,
    title,
    status,
    text,
    footer
  );

  screen.append(panel);

  document.body.replaceChildren(screen);
}


/* FUNKTION startMaintenanceWatch: Prüft regelmäßig, ob der Wartungsmodus gewechselt hat. */
function startMaintenanceWatch(isAdministrator) {
  if (isAdministrator) {
    return;
  }

  setInterval(
    async () => {
      const maintenance =
        await loadMaintenanceStatus();

      const maintenanceIsVisible =
        document.body.dataset
          .maintenanceActive ===
        "true";

      if (
        maintenance.enabled &&
        !maintenanceIsVisible
      ) {
        showMaintenanceScreen(
          maintenance.message
        );

        return;
      }

      if (
        !maintenance.enabled &&
        maintenanceIsVisible
      ) {
        window.location.reload();
      }
    },
    15000
  );
}


/* =========================================================
   ARCHIV STARTEN
========================================================= */

/* EREIGNISSTEUERUNG: Reagiert auf Laden oder Bedienung der Webseite. */
document.addEventListener(
  "DOMContentLoaded",
  async () => {

    const mindUser =
      await loadMindUserFromSupabase();

      if (mindUser?.access_code) {
      await recordMindVisit(
      mindUser.access_code
     );
    }

    const userLevel =
      Number.parseInt(
        mindUser?.level,
        10
      ) || 0;

    const isAdministrator =
      userLevel >= 100;

    const maintenance =
      await loadMaintenanceStatus();

    startMaintenanceWatch(
      isAdministrator
    );

    if (
      maintenance.enabled &&
      !isAdministrator
    ) {
      showMaintenanceScreen(
        maintenance.message
      );

      return;
    }

/* =====================================================
   ARCHIVMUSIK \u2013 PLAYLIST UND STEUERUNG
===================================================== */

/* MUSIKLISTE: Hier die Pfade zu den MP3-Dateien eintragen. */
const playlist = [
  "sounds/archivmusik.mp3",
  "sounds/archivmusik1.mp3",
  "sounds/archivmusik2.mp3",
  "sounds/archivmusik3.mp3",
  "sounds/archivmusik4.mp3",
  "sounds/archivmusik5.mp3",
  "sounds/archivmusik6.mp3",
  "sounds/archivmusik7.mp3",
  "sounds/archivmusik8.mp3",
  "sounds/archivmusik9.mp3",
  "sounds/archivmusik10.mp3",
  "sounds/archivmusik11.mp3",
  "sounds/archivmusik12.mp3",
  "sounds/archivmusik13.mp3",
  "sounds/archivmusik14.mp3",
  "sounds/archivmusik15.mp3",
  "sounds/archivmusik16.mp3",
  "sounds/archivmusik17.mp3",
  "sounds/archivmusik18.mp3",
  "sounds/archivmusik19.mp3",
  "sounds/archivmusik20.mp3",
  "sounds/archivmusik21.mp3",
  "sounds/archivmusik22.mp3",
  "sounds/archivmusik23.mp3",
  "sounds/archivmusik24.mp3",
  "sounds/archivmusik25.mp3",
  "sounds/archivmusik26.mp3",
  "sounds/archivmusik27.mp3",
  "sounds/archivmusik28.mp3",
  "sounds/archivmusik29.mp3",
  "sounds/archivmusik30.mp3",
  "sounds/archivmusik31.mp3",
  "sounds/archivmusik32.mp3",
  "sounds/archivmusik33.mp3",
  "sounds/archivmusik34.mp3",
  "sounds/archivmusik35.mp3",
  "sounds/archivmusik36.mp3",
  "sounds/archivmusik37.mp3",
  "sounds/archivmusik38.mp3",
  "sounds/archivmusik39.mp3",
];

const archiveAudio = new Audio();

/* LAUTSTÄRKE: 0 = stumm, 1 = volle Lautstärke. */
archiveAudio.volume = 0.35;
archiveAudio.preload = "auto";

let currentTrackIndex = -1;
let audioIsActive = false;


/* Button immer frisch suchen, weil home.html sp\u00E4ter geladen wird */
/* FUNKTION getAudioButton: Findet den Button zum Ein- und Ausschalten der Musik. */
function getAudioButton() {
  return document.getElementById("audioToggle");
}


/* Zuf\u00E4lligen Titel ausw\u00E4hlen \u2013 nicht zweimal direkt denselben */
/* FUNKTION getRandomTrackIndex: Wählt einen zufälligen Musiktitel, möglichst nicht zweimal denselben. */
function getRandomTrackIndex() {
  if (playlist.length <= 1) {
    return 0;
  }

  let newIndex;

  do {
    newIndex =
      Math.floor(Math.random() * playlist.length);
  } while (newIndex === currentTrackIndex);

  return newIndex;
}


/* Titel laden und abspielen */
/* FUNKTION playTrack: Lädt und startet den ausgewählten Titel. */
async function playTrack(index) {
  if (!audioIsActive) {
    return;
  }

  currentTrackIndex = index;

  /*
    Erstellt eine vollst\u00E4ndige Adresse aus dem relativen Pfad.
    Das verhindert Probleme mit Unterseiten wie data/home.html.
  */
  const trackUrl =
    new URL(
      playlist[currentTrackIndex],
      document.baseURI
    ).href;

  archiveAudio.pause();
  archiveAudio.src = trackUrl;
  archiveAudio.currentTime = 0;

  try {
    await archiveAudio.play();

    console.log(
      "Archivmusik gestartet:",
      trackUrl
    );
  } catch (error) {
    console.error(
      "Archivmusik konnte nicht gestartet werden:",
      trackUrl,
      error
    );

    audioIsActive = false;

    const button = getAudioButton();

    if (button) {
      button.textContent =
        "AUDIOFEHLER \u2013 DATEIPFAD PR\u00DCFEN";

      button.classList.remove("active");
    }
  }
}


/* Archivmusik einschalten */
/* FUNKTION enableArchiveAudio: Aktiviert die Archivmusik. */
function enableArchiveAudio() {
  if (playlist.length === 0) {
    return;
  }

  audioIsActive = true;

  const button = getAudioButton();

  if (button) {
    button.textContent =
      "ARCHIV-AUDIO DEAKTIVIEREN";

    button.classList.add("active");
  }

  playTrack(
    getRandomTrackIndex()
  );
}


/* Archivmusik ausschalten */
/* FUNKTION disableArchiveAudio: Stoppt die Archivmusik. */
function disableArchiveAudio() {
  audioIsActive = false;

  archiveAudio.pause();
  archiveAudio.currentTime = 0;

  const button = getAudioButton();

  if (button) {
    button.textContent =
      "ARCHIV-AUDIO AKTIVIEREN";

    button.classList.remove("active");
  }
}


/* Funktioniert auch bei sp\u00E4ter geladenem home.html */
/* EREIGNISSTEUERUNG: Reagiert auf Laden oder Bedienung der Webseite. */
document.addEventListener("click", event => {
  const button =
    event.target.closest("#audioToggle");

  if (!button) {
    return;
  }

  if (audioIsActive) {
    disableArchiveAudio();
  } else {
    enableArchiveAudio();
  }
});


/* Zeigt Lade- oder Dateifehler direkt an */
archiveAudio.addEventListener("error", () => {
  const button = getAudioButton();

  console.error(
    "Fehler beim Laden der Musikdatei:",
    archiveAudio.src,
    archiveAudio.error
  );

  if (button) {
    button.textContent =
      "DATEI NICHT GEFUNDEN";

    button.classList.remove("active");
  }

  audioIsActive = false;
});

/* Nach jedem Titel zuf\u00E4llig einen neuen ausw\u00E4hlen */
archiveAudio.addEventListener("ended", () => {
  if (!audioIsActive) return;

  playTrack(getRandomTrackIndex());
});



    /* =====================================================
       GRUNDELEMENTE
    ===================================================== */

    const bootScreen =
      document.getElementById(
        "bootScreen"
      );

    const bootStatus =
      document.getElementById(
        "bootStatus"
      );

    const bootIdentity =
      document.getElementById(
        "bootIdentity"
      );

    const bootUserName =
      document.getElementById(
        "bootUserName"
      );

    const bootAccessRank =
      document.getElementById(
        "bootAccessRank"
      );

    const bootWelcome =
      document.getElementById(
        "bootWelcome"
      );

    const contentArea =
      document.getElementById(
        "contentArea"
      );

    const homeButton =
      document.getElementById(
        "homeButton"
      );

    const archiveUserName =
      document.getElementById(
        "archiveUserName"
      );

    const archiveAccessRank =
      document.getElementById(
        "archiveAccessRank"
      );

    const archiveUserLevel =
      document.getElementById(
        "archiveUserLevel"
      );

    const menuButtons =
      [
        ...document.querySelectorAll(
          ".menuButton"
        )
      ];



    /* =====================================================
       RANGDATEN
    ===================================================== */

/* RANGTEXTE: Namen, Titel und Mottos der Sicherheitsränge. */
    const rankInformation = {

      KEINE: {
        title:
          "Unbekannter Besucher",

        motto:
          "Das Archiv beobachtet jeden, der seine Hallen betritt."
      },


      DELTA: {
        title:
          "Neugieriger Aktenleser",

        motto:
          "Jede Wahrheit beginnt mit der Neugier, eine Akte zu \u00F6ffnen."
      },


      GAMMA: {
        title:
          "Bewahrer der Chroniken",

        motto:
          "Erinnerungen vergehen. Die Chroniken vergessen niemals."
      },


      BETA: {
        title:
          "Forscher der Unterwelt",

        motto:
          "Wer in die Dunkelheit blickt, muss lernen, ihr zu widerstehen."
      },


      ALPHA: {
        title:
          "H\u00FCter des Archivs",

        motto:
          "Das Archiv zu sch\u00FCtzen bedeutet, die Wahrheit zu bewahren."
      },


      OMEGA: {
        title:
          "Sch\u00F6pfer des Archivs",

        motto:
          "Der Sch\u00F6pfer schreibt nicht die Wahrheit. Er erschafft den Ort, an dem sie bewahrt wird."
      }

    };


    /* =====================================================
       RANG AUS LEVEL BERECHNEN
    ===================================================== */

/* FUNKTION getRankName: Ermittelt aus dem Level den Rang. */
    function getRankName(level) {
      const numericLevel =
        Number(level) || 0;

      if (numericLevel >= 100) {
        return "OMEGA";
      }

      if (numericLevel >= 50) {
        return "ALPHA";
      }

      if (numericLevel >= 20) {
        return "BETA";
      }

      if (numericLevel >= 10) {
        return "GAMMA";
      }

      if (numericLevel >= 1) {
        return "DELTA";
      }

      return "KEINE";
    }


    /* =====================================================
       BENUTZERPROFIL ERSTELLEN
    ===================================================== */

/* FUNKTION createUserProfile: Erstellt ein Profilobjekt mit Name, Level, Rang und Beschreibung. */
    function createUserProfile(
      userData
    ) {
      const level =
        Number(
          userData?.level || 0
        );

      const rank =
        getRankName(level);

      const defaultRankData =
        rankInformation[rank] ||
        rankInformation.KEINE;

      return {
        name:
          userData?.name ||
          "GAST",

        level,

        rank,

        title:
          userData?.title ||
          defaultRankData.title,

        motto:
          userData?.motto ||
          defaultRankData.motto
      };
    }


    /* =====================================================
       STANDARDPROFIL
    ===================================================== */

    let currentUser =
      createUserProfile({
        name:
          "GAST",

        level:
          0
      });


    /* =====================================================
       ZUGANGSCODE AUS URL LADEN
    ===================================================== */

/* FUNKTION loadAccessCode: Prüft den Zugangscode und übernimmt das Benutzerprofil. */
    function loadAccessCode() {
      const parameters =
        new URLSearchParams(
          window.location.search
        );

      const code =
        String(
          parameters.get("code") ||
          ""
        ).trim();

      const supabaseCode =
        String(
          mindUser?.access_code ||
          ""
        ).trim();


      /*
        Dynamischer Zuschauerzugang
        aus Supabase
      */

      if (
        mindUser &&
        code &&
        code === supabaseCode
      ) {
        currentUser =
          createUserProfile({
            name:
              String(
                mindUser.twitch_name ||
                "UNBEKANNTER NUTZER"
              ).toUpperCase(),

            level:
              Number.parseInt(
                mindUser.level,
                10
              ) || 1
          });
      }

      updateUserTerminal();
      updateMenuAccess();
    }


    /* =====================================================
       BENUTZERANZEIGE OBEN RECHTS
    ===================================================== */

/* FUNKTION updateUserTerminal: Aktualisiert Benutzername, Rang und Level in der Kopfzeile. */
    function updateUserTerminal() {
      if (archiveUserName) {
        archiveUserName.textContent =
        currentUser.level > 0
        ? currentUser.name
        : "GAST";
    }

      if (archiveAccessRank) {
        archiveAccessRank.textContent =
        currentUser.rank;

        archiveAccessRank.className =
        "userTerminalValue";

    const rankClass =
        `access${capitalizeWord(
        currentUser.rank.toLowerCase()
        )}`;

        archiveAccessRank.classList.add(
        rankClass
      );
  }

  if (archiveUserLevel) {
    archiveUserLevel.textContent =
      currentUser.level;
  }
}

/* =====================================================
   MEN\u00DCZUGRIFF AKTUALISIEREN
===================================================== */

/* FUNKTION updateMenuAccess: Kennzeichnet Menüpunkte als gesperrt oder freigeschaltet. */
function updateMenuAccess() {

  menuButtons.forEach(
    button => {

      const requiredLevel =
        getRequiredLevel(
          button
        );

      const hasAccess =
        currentUser.level >=
        requiredLevel;


      /* Freigeschaltet / gesperrt markieren */

      button.classList.toggle(
        "unlocked",
        hasAccess
      );

      button.classList.toggle(
        "locked",
        !hasAccess
      );
   })
}
   

    /* =====================================================
       STARTSEQUENZ
    ===================================================== */

/* FUNKTION updateBootIdentity: Schreibt Benutzername und Rang auf den Startbildschirm. */
    function updateBootIdentity() {
      if (bootUserName) {
        bootUserName.textContent =
          currentUser.level > 0
            ? currentUser.name
            : "UNBEKANNTER BESUCHER";
      }

      if (!bootAccessRank) {
        return;
      }

      bootAccessRank.textContent =
        `${currentUser.rank} \u2013 LEVEL ${currentUser.level}`;

      bootAccessRank.className =
        "bootIdentityValue";

      const rankClass =
        currentUser.rank
          .toLowerCase();

      if (
        [
          "omega",
          "alpha",
          "beta",
          "gamma",
          "delta"
        ].includes(rankClass)
      ) {
        bootAccessRank
          .classList
          .add(rankClass);
      } else {
        bootAccessRank
          .classList
          .add("none");
      }
    }


    function startBootSequence() {
      setTimeout(() => {
        setBootStatus(
          "IDENTIT\u00C4T WIRD GEPR\u00DCFT..."
        );
      }, 1000);


      setTimeout(() => {
        updateBootIdentity();

        if (bootIdentity) {
          bootIdentity
            .classList
            .add("show");
        }

        setBootStatus(
          "IDENTIT\u00C4T BEST\u00C4TIGT"
        );
      }, 2000);


      setTimeout(() => {
        if (bootWelcome) {
          bootWelcome.textContent =
            currentUser.level > 0
              ? `WILLKOMMEN ZUR\u00DCCK, ${currentUser.name}`
              : "WILLKOMMEN IM M.I.N.D. ARCHIV";

          bootWelcome
            .classList
            .add("show");
        }

        setBootStatus(
          "SICHERHEITSFREIGABE AKZEPTIERT"
        );
      }, 5000);


      setTimeout(() => {
        setBootStatus(
          "ARCHIVZENTRALE WIRD GELADEN..."
        );
      }, 7000);


      setTimeout(async () => {
        await showHome();
        showFirstVisitWelcome();
        if (bootScreen) {
          bootScreen
            .classList
            .add("hidden");
        }
      }, 10000);
    }


    function setBootStatus(text) {
      if (bootStatus) {
        bootStatus.textContent =
          text;
      }
    }


    /* =====================================================
       MEN\u00DCMARKIERUNG
    ===================================================== */

    function clearActiveButtons() {
      menuButtons.forEach(
        button => {
          button.classList.remove(
            "active"
          );
        }
      );
    }


    function activateMenuButton(
      pageName
    ) {
      clearActiveButtons();

      const normalizedPage =
        normalizePageName(
          pageName
        );

      const selectedButton =
        menuButtons.find(
          button => {
            return (
              normalizePageName(
                button.dataset.page
              ) === normalizedPage
            );
          }
        );

      if (selectedButton) {
        selectedButton
          .classList
          .add("active");
      }
    }


    /* =====================================================
       DATEIPFADE
    ===================================================== */

    function normalizePageName(
      pageName
    ) {
      if (!pageName) {
        return "";
      }

      return String(pageName)
        .replace(/^data\//, "")
        .replace(/\.html$/, "");
    }


    function createFilePath(
      pageName
    ) {
      const normalizedPage =
        normalizePageName(
          pageName
        );

      if (!normalizedPage) {
        return null;
      }

      return (
        `data/${normalizedPage}.html`
      );
    }


/* =====================================================
   HANDY \u2013 NACH DEM LADEN ZUM INHALT SPRINGEN
===================================================== */


function scrollToContentOnMobile() {

  /* Nur auf Handy und Tablet ausf\u00FChren */
  if (
    !window.matchMedia("(max-width: 960px)").matches ||
    !contentArea
  ) {
    return;
  }

  /*
    Kurz warten, damit der neue Inhalt zuerst
    vollst\u00E4ndig in die Seite eingesetzt werden kann.
  */
  setTimeout(() => {

    const position =
      contentArea.getBoundingClientRect().top +
      window.scrollY -
      12;

    window.scrollTo({
      top: position,
      behavior: "smooth"
    });

  }, 100);


  /*
    Sicherheitskorrektur:
    Falls Bilder oder andere Elemente die Seite
    nachtr\u00E4glich verschieben, wird die Position
    noch einmal korrigiert.
  */
  setTimeout(() => {

    const position =
      contentArea.getBoundingClientRect().top +
      window.scrollY -
      12;

    window.scrollTo({
      top: position,
      behavior: "auto"
    });

  }, 600);
}

/* =====================================================
   PC – BEIM AKTENWECHSEL NACH OBEN SPRINGEN
===================================================== */

function scrollToTopOnDesktop() {
  if (
    window.matchMedia(
      "(max-width: 960px)"
    ).matches
  ) {
    return;
  }

  window.scrollTo({
    top: 0,
    left: 0,
    behavior: "auto"
  });
}

    /* =====================================================
   KLASSIFIZIERTE AKTENNACHTR\u00C4GE
===================================================== */


/* =====================================================
   LEVELFREIGABE DER REKONSTRUIERTEN ÜBERLIEFERUNGEN
===================================================== */
function connectArchiveAddendumAccess() {
  document.querySelectorAll("details.mindArchiveAddendum[data-reveal-level]")
    .forEach(details => {
      const requiredLevel = Number(details.dataset.revealLevel);
      const allowed = Number.isFinite(requiredLevel) &&
        currentUser.level >= requiredLevel;
      const summary = details.querySelector("summary");
      const status = details.querySelector(".addendumStatus");

      if (status) {
        status.textContent = allowed
          ? "FREIGEGEBEN · LEVEL " + requiredLevel
          : "GESPERRT · LEVEL " + requiredLevel;
      }
      details.classList.toggle("locked", !allowed);
      details.classList.toggle("unlocked", allowed);
      if (!allowed) details.open = false;

      // Ein gesperrter Nachtrag lässt sich weder per Klick noch per Tastatur öffnen.
      if (summary) {
        summary.setAttribute("aria-disabled", String(!allowed));
        summary.addEventListener("click", event => {
          if (!allowed) event.preventDefault();
        });
        summary.addEventListener("keydown", event => {
          if (!allowed && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
          }
        });
      }
      details.addEventListener("toggle", () => {
        if (!allowed && details.open) details.open = false;
      });

      // Rückweg direkt im jeweiligen Aktennachtrag, nicht unten in der gesamten Akte.
      const addendumNumber = [...document.querySelectorAll(
        "details.mindArchiveAddendum[data-reveal-level]"
      )].indexOf(details) + 1;
      
const returnEpisodes = {
  1: {
    page: "kapitel/kapitel_2/kapitel_2_episode_2",
    title: "EPISODE 2 - DIE ERSTEN OPFER"
  },
  2: {
    page: "kapitel/kapitel_2/kapitel_2_episode_3",
    title: "EPISODE 3 - STIMMEN AUS DER DUNKELHEIT"
  },
  3: {
    page: "kapitel/kapitel_2/kapitel_2_episode_4",
    title: "EPISODE 4 - EINE UNERWARTETE VERBINDUNG"
  },
  4: {
    page: "kapitel/kapitel_2/kapitel_2_episode_5",
    title: "EPISODE 5 - DAS ECHO DER VERGANGENHEIT"
  },
  5: {
    page: "kapitel/kapitel_2/kapitel_2_episode_6",
    title: "EPISODE 6 - WALPURGISNACHT"
  }
};

      const target = returnEpisodes[addendumNumber];
      const content = details.querySelector(".addendumContent");
      if (allowed && target && content && !content.querySelector(".archiveAddendumReturn")) {
        const returnButton = document.createElement("button");
        returnButton.type = "button";
        returnButton.className = "archiveReadingGuideButton archiveAddendumReturn";
        returnButton.textContent = `WEITER ZU: ${target.title}`;
        returnButton.style.marginTop = "20px";
        returnButton.addEventListener("click", () => openArchivePage(target.page, returnButton));
        content.append(returnButton);
      }
    });
}

function connectClassifiedReveals() {
  const revealBlocks =
    document.querySelectorAll(
      ".classifiedReveal"
    );

  revealBlocks.forEach(
    block => {
      const requiredLevel =
        Number(
          block.dataset.revealLevel
        ) || 999;

      const status =
        block.querySelector(
          "[data-reveal-status]"
        );

      const button =
        block.querySelector(
          "[data-reveal-button]"
        );

      const content =
        block.querySelector(
          "[data-reveal-content]"
        );

      const hasAccess =
        currentUser.level >=
        requiredLevel;


      block.classList.toggle(
        "classifiedRevealUnlocked",
        hasAccess
      );

      block.classList.toggle(
        "classifiedRevealLocked",
        !hasAccess
      );


      if (status) {
        status.textContent =
          hasAccess
            ? `SICHERHEITSFREIGABE BEST\u00C4TIGT \u00B7 LEVEL ${requiredLevel}`
            : `ZUGRIFF GESPERRT \u00B7 LEVEL ${requiredLevel} BEN\u00D6TIGT`;
      }


      if (!button || !content) {
        return;
      }


      /* Inhalt beim Laden immer schlie\u00DFen */

      content.hidden = true;

      button.hidden =
        !hasAccess;


      if (!hasAccess) {
        return;
      }


      /*
        Verhindert doppelte Klickverbindungen,
        falls die Seite erneut aktualisiert wird.
      */

      if (
        button.dataset.revealConnected ===
        "true"
      ) {
        return;
      }

      button.dataset.revealConnected =
        "true";


      button.addEventListener(
        "click",
        () => {
          const contentWillOpen =
            content.hidden;

          content.hidden =
            !contentWillOpen;

          block.classList.toggle(
            "classifiedRevealOpen",
            contentWillOpen
          );

          button.textContent =
            contentWillOpen
              ? "AKTENNACHTRAG SCHLIESSEN"
              : "AKTENNACHTRAG ENTSCHL\u00DCSSELN";
        }
      );
    }
  );
}


/* =====================================================
   NACHRICHT AN DAS ARCHIV
===================================================== */

function connectArchiveMessageTerminal(
  currentFilePath = ""
) {
  const openButton =
    document.querySelector(
      "[data-message-open]"
    );

  const messagePanel =
    document.querySelector(
      "[data-message-panel]"
    );

  const messageForm =
    document.querySelector(
      "[data-message-form]"
    );

  const cancelButton =
    document.querySelector(
      "[data-message-cancel]"
    );

  const sendButton =
    document.querySelector(
      "[data-message-send]"
    );

  const messageText =
    document.querySelector(
      "[data-message-text]"
    );

  const messageCount =
    document.querySelector(
      "[data-message-count]"
    );

  const messageStatus =
    document.querySelector(
      "[data-message-status]"
    );


  /*
    Die Funktion wird nur auf Seiten mit
    einem Nachrichtenfenster ausgeführt.
  */

  if (
    !openButton ||
    !messagePanel ||
    !messageForm ||
    !messageText ||
    !messageStatus
  ) {
    return;
  }


  const accessCode =
    String(
      mindUser?.access_code || ""
    ).trim();


  /*
    Besucher ohne gültigen Archivzugang
    dürfen keine Nachricht übermitteln.
  */

  if (!accessCode) {
    openButton.disabled = true;

    openButton.textContent =
      "GÜLTIGER ARCHIVZUGANG BENÖTIGT";

    return;
  }


  function clearMessageStatus() {
    messageStatus.textContent = "";

    messageStatus.classList.remove(
      "messageSuccess",
      "messageError"
    );
  }


  function updateCharacterCount() {
    if (!messageCount) {
      return;
    }

    messageCount.textContent =
      messageText.value.length;
  }


  /*
    Nachrichtenfenster öffnen
  */

  openButton.addEventListener(
    "click",
    () => {
      clearMessageStatus();

      messagePanel.hidden = false;

      openButton.hidden = true;

      window.setTimeout(
        () => {
          messageText.focus();
        },
        100
      );
    }
  );


  /*
    Nachrichtenfenster schließen
  */

  cancelButton?.addEventListener(
    "click",
    () => {
      messagePanel.hidden = true;

      openButton.hidden = false;

      clearMessageStatus();
    }
  );


  /*
    Zeichenzähler
  */

  messageText.addEventListener(
    "input",
    updateCharacterCount
  );

  updateCharacterCount();


  /*
    Nachricht an Supabase senden
  */

  messageForm.addEventListener(
    "submit",
    async event => {
      event.preventDefault();

      clearMessageStatus();

      const formData =
        new FormData(
          messageForm
        );

      const category =
        String(
          formData.get("category") || ""
        ).trim();

      const message =
        String(
          formData.get("message") || ""
        ).trim();


      if (!message) {
        messageStatus.textContent =
          "BITTE GIB EINE NACHRICHT EIN.";

        messageStatus.classList.add(
          "messageError"
        );

        messageText.focus();

        return;
      }


      if (sendButton) {
        sendButton.disabled = true;

        sendButton.textContent =
          "NACHRICHT WIRD ÜBERMITTELT...";
      }


      try {
        const response =
          await fetch(
            `${SUPABASE_URL}/rest/v1/rpc/submit_mind_message`,
            {
              method: "POST",

              headers: {
                apikey:
                  SUPABASE_PUBLISHABLE_KEY,

                "Content-Type":
                  "application/json"
              },

              body: JSON.stringify({
                p_access_code:
                  accessCode,

                p_category:
                  category,

                p_message:
                  message,

                p_archive_page:
                  currentFilePath
              })
            }
          );


        if (!response.ok) {
          let errorMessage =
            "DIE NACHRICHT KONNTE NICHT ÜBERMITTELT WERDEN.";

          try {
            const errorData =
              await response.json();

            const serverMessage =
              String(
                errorData?.message || ""
              );

            if (
              serverMessage.includes(
                "Bitte warte kurz"
              )
            ) {
              errorMessage =
                "BITTE WARTE EINE MINUTE, BEVOR DU EINE WEITERE NACHRICHT SENDEST.";
            }
          } catch (error) {
            console.warn(
              "M.I.N.D.: Serverantwort konnte nicht gelesen werden.",
              error
            );
          }

          throw new Error(
            errorMessage
          );
        }


        messageForm.reset();

        updateCharacterCount();

        messageStatus.textContent =
          "NACHRICHT ERFOLGREICH AN DAS ARCHIV ÜBERMITTELT.";

        messageStatus.classList.add(
          "messageSuccess"
        );

      } catch (error) {
        console.error(
          "M.I.N.D.: Nachricht konnte nicht gesendet werden:",
          error
        );

        messageStatus.textContent =
          error.message ||
          "DIE NACHRICHT KONNTE NICHT ÜBERMITTELT WERDEN.";

        messageStatus.classList.add(
          "messageError"
        );

      } finally {
        if (sendButton) {
          sendButton.disabled = false;

          sendButton.textContent =
            "NACHRICHT ÜBERMITTELN";
        }
      }
    }
  );
}


    /* =====================================================
       HTML-DATEI LADEN
    ===================================================== */

    /* =====================================================
   AUTOMATISCHE SPRECHERLEGENDE
===================================================== */

function addSpeakerLegends() {

  const speakers = {
    sl: "Slasher",
    ma: "Matthias",
    ko: "Kon'dor",
    li: "Liam",
    ok: "Okkultist",
    as: "Askarion",
    ob: "Der Oberste",
    br1: "Bruder 1",
    br2: "Bruder 2",
    ne: "Nebenrollen"
  };

  function createLegend(container, isAddendum = false) {

    if (container.querySelector(":scope > .speakerLegend")) {
      return;
    }

    const dialogues = [...container.querySelectorAll(".storyDialogue")]
      .filter(dialogue => {
        if (dialogue.closest(".classifiedReveal")) {
          return false;
        }

        return isAddendum
          ? dialogue.closest(".addendumContent") === container
          : !dialogue.closest(".mindArchiveAddendum");
      });

    const activeSpeakers = Object.entries(speakers)
      .filter(([code]) =>
        dialogues.some(dialogue =>
          dialogue.classList.contains(code)
        )
      );

    if (!activeSpeakers.length) return;

    const legend = document.createElement("div");
    legend.className = "speakerLegend";

    const title = document.createElement("div");
    title.className = "speakerLegendTitle";
    title.textContent = "M.I.N.D. // SPRECHERIDENTIFIKATION";

    const list = document.createElement("div");
    list.className = "speakerLegendList";

    activeSpeakers.forEach(([code, name]) => {

      const item = document.createElement("div");

      item.className =
        `storyDialogue ${code} speakerLegendItem`;

      item.textContent = name;

      list.append(item);
    });

    legend.append(title, list);

    const subtitle = container.querySelector(".archiveSubtitle");

    if (!isAddendum && subtitle &&
        !subtitle.closest(".mindArchiveAddendum")) {
      subtitle.after(legend);
    } else {
      container.prepend(legend);
    }
  }

  createLegend(contentArea);

  contentArea.querySelectorAll(
    ".mindArchiveAddendum.unlocked .addendumContent"
  ).forEach(container => {
    createLegend(container, true);
  });
}

async function loadPage(filePath) {
  if (
    !contentArea ||
    !filePath
  ) {
    return false;
  }

  try {
    const separator =
      filePath.includes("?")
        ? "&"
        : "?";

    const response =
      await fetch(
        `${filePath}${separator}v=${Date.now()}`
      );

    if (!response.ok) {
      throw new Error(
        `Datei nicht gefunden: ${filePath}`
      );
    }

    const html =
      await response.text();

    contentArea.innerHTML =
      html;
      
    connectArchiveMessageTerminal(
      filePath
    );
    connectPageButtons();
    updateDynamicPageInformation();
    updatePageTileAccess();
    connectClassifiedReveals();
    connectArchiveAddendumAccess();
    addSpeakerLegends();
    addArchiveReadingGuide(filePath);

    /* Auf dem PC nach ganz oben springen */
    scrollToTopOnDesktop();

    /* Auf dem Handy automatisch zum ge\u00F6ffneten Inhalt springen */
    scrollToContentOnMobile();

    return true;

  } catch (error) {
    console.error(
      "M.I.N.D.-Archivfehler:",
      error
    );

    showFileError(
      filePath
    );

    return false;
  }
}

    

    /* =====================================================
       DYNAMISCHE SEITENINFORMATIONEN
    ===================================================== */

    function updateDynamicPageInformation() {
      setTextForAll(
        "[data-current-user]",
        currentUser.level > 0
          ? currentUser.name
          : "UNBEKANNTER BESUCHER"
      );

      setTextForAll(
        "[data-current-rank]",
        currentUser.rank
      );

      setTextForAll(
        "[data-current-level]",
        currentUser.level
      );

      setTextForAll(
        "[data-current-title]",
        currentUser.title
      );

      setTextForAll(
        "[data-current-motto]",
        `\u201E${currentUser.motto}\u201C`
      );

      setTextForAll(
        "[data-access-description]",
        getAccessDescription()
      );

      updateArchiveCounts();
      updateHomeUnlockOverview();
    }


    function setTextForAll(
      selector,
      value
    ) {
      document
        .querySelectorAll(
          selector
        )
        .forEach(
          element => {
            element.textContent =
              value;
          }
        );
    }


    function getAccessDescription() {
      switch (
        currentUser.rank
      ) {
        case "OMEGA":
          return (
            "SCH\u00D6PFER DES ARCHIVS"
          );

        case "ALPHA":
          return (
            "H\u00DCTER DES ARCHIVS"
          );

        case "BETA":
          return (
            "FORSCHER DER UNTERWELT"
          );

        case "GAMMA":
          return (
            "BEWAHRER DER CHRONIKEN"
          );

        case "DELTA":
          return (
            "NEUGIERIGER AKTENLESER"
          );

        default:
          return (
            "KEINE ARCHIVFREIGABE"
          );
      }
    }


    function updateArchiveCounts() {
      let unlockedCount =
        0;

      let lockedCount =
        0;

      menuButtons.forEach(
        button => {
          const requiredLevel =
            getRequiredLevel(
              button
            );

          if (
            currentUser.level >=
            requiredLevel
          ) {
            unlockedCount++;
          } else {
            lockedCount++;
          }
        }
      );

      setTextForAll(
        "[data-unlocked-count]",
        unlockedCount
      );

      setTextForAll(
        "[data-locked-count]",
        lockedCount
      );
    }


    /* =====================================================
       HOME-SEITE
    ===================================================== */

    /* =====================================================
   FREIGABEPLAN DER ARCHIVINHALTE
===================================================== */

const archiveUnlockPlan = [

  {
    level: 1,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "PROLOG",
    page: "kapitel/prolog"
  },

  {
    level: 2,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 1 \u2013 STIMMEN IM WALD",
    page: "kapitel/kapitel_1/kapitel_1_episode_1"
  },

  {
    level: 2,
    type: "PERSONENAKTE",
    title: "MATTHIAS",
    page: "personenarchiv/matthias"
  },

  {
    level: 3,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 2 \u2013 LIAM",
    page: "kapitel/kapitel_1/kapitel_1_episode_2"
  },

  {
    level: 4,
    type: "PERSONENAKTE",
    title: "LIAM",
    page: "personenarchiv/liam"
  },

  {
    level: 4,
    type: "PERSONENAKTE",
    title: "DER OKKULTIST",
    page: "personenarchiv/der_okkultist"
  },

  {
    level: 5,
    type: "ARTEFAKTAKTE",
    title: "GESCHICHTE DER MASKEN",
    page: "masken_des_unheils/geschichte"
  },

  {
    level: 5,
    type: "ARTEFAKTAKTE",
    title: "ASKARION",
    page: "masken_des_unheils/askarion"
  },

  {
    level: 6,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 3 \u2013 THAR\u2019GHUL",
    page: "kapitel/kapitel_1/kapitel_1_episode_3"
  },

  {
    level: 7,
    type: "ORTSAKTE",
    title: "DIE FESTUNG THAR\u2019GHUL",
    page: "ortsarchiv/die_festung_tharghul"
  },

  {
    level: 7,
    type: "PERSONENAKTE",
    title: "DIE BRUDERSCHAFT VON THAR\u2019GHUL",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul"
  },

  {
    level: 8,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 4 \u2013 DAS RITUAL",
    page: "kapitel/kapitel_1/kapitel_1_episode_4"
  },

  {
    level: 9,
    type: "BESTIARIUM",
    title: "SLASHER",
    page: "bestarium/slasher"
  },

  {
    level: 9,
    type: "BESTIARIUM",
    title: "KON'DOR - DER TODESVOGEL",
    page: "bestarium/kondor"
  },

  {
    level: 10,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "KAPITEL 2 - DIE JAGD · EPISODE 1 - DER PLAN",
    page: "kapitel/kapitel_2/kapitel_2_episode_1"
  },

  {
    level: 10,
    type: "PERSONENARCHIV · AKTENNACHTRAG",
    title: "DIE BRUDERSCHAFT VON THAR'GHUL - AUFZEICHNUNG 1",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul",
  },

  {
    level: 11,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 2 - DIE ERSTEN OPFER",
    page: "kapitel/kapitel_2/kapitel_2_episode_2"
  },

  {
    level: 11,
    type: "PERSONENARCHIV · AKTENNACHTRAG",
    title: "DIE BRUDERSCHAFT VON THAR'GHUL - AUFZEICHNUNG 2",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul",
  },

  {
    level: 12,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 3 - STIMMEN AUS DER DUNKELHEIT",
    page: "kapitel/kapitel_2/kapitel_2_episode_3"
  },  

  {
    level: 12,
    type: "PERSONENARCHIV · AKTENNACHTRAG",
    title: "DIE BRUDERSCHAFT VON THAR'GHUL - AUFZEICHNUNG 3",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul",
  },

  {
    level: 13,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 4 - EINE UNERWARTETE VERBINDUNG",
    page: "kapitel/kapitel_2/kapitel_2_episode_4"
  },  
  
  {
    level: 13,
    type: "PERSONENARCHIV · AKTENNACHTRAG",
    title: "DIE BRUDERSCHAFT VON THAR'GHUL - AUFZEICHNUNG 4",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul",
  },

  {
    level: 14,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 5 - DAS ECHO DER VERGANGENHEIT",
    page: "kapitel/kapitel_2/kapitel_2_episode_5"
  },  

  {
    level: 15,
    type: "PERSONENARCHIV · AKTENNACHTRAG",
    title: "DIE BRUDERSCHAFT VON THAR'GHUL - AUFZEICHNUNG 5",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul",
  },  

  {
    level: 100,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 6 - WALPURGISNACHT",
    page: "kapitel/kapitel_2/kapitel_2_episode_6"
  }, 

  {
    level: 100,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "KAPITEL 3 - DIE ERLÖSUNG · EPISODE 1 - EIN ALTER BEKANNTER",
    page: "kapitel/kapitel_3/kapitel_3_episode_1"
  }, 

  {
    level: 100,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 2 - ???",
    page: "kapitel/kapitel_3/kapitel_3_episode_2"
  }, 

  {
    level: 100,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 3 - ???",
    page: "kapitel/kapitel_3/kapitel_3_episode_3"
  }, 

  {
    level: 100,
    type: "CHRONIKEN DER DUNKELHEIT",
    title: "EPISODE 4 - ???",
    page: "kapitel/kapitel_3/kapitel_3_episode_4"
  }, 

  {  
    level: 99,
    type: "PERSONENARCHIV · AKTENNACHTRAG",
    title: "DIE BRUDERSCHAFT VON THAR'GHUL - AUFZEICHNUNG 6",
    page: "personenarchiv/die_bruderschaft_von_thar'ghul",
  }, 

  {
    level: 99,
    type: "BESTIARIUM · AKTENNACHTRAG",
    title: "KON'DOR - WEITERE INFORMATIONEN ZU KON'DOR",
    page: "bestarium/kondor",
    showInGuide: false
  }

  

];


/* =====================================================
   LEITFADEN AM ENDE EINER ARCHIVAKTE
===================================================== */

function addArchiveReadingGuide(currentFilePath) {
  if (!contentArea || !currentFilePath) return;

  const currentPage = normalizePageName(currentFilePath);
  const guideUnlockPlan = archiveUnlockPlan.filter(item => item.showInGuide !== false);
  const currentIndex = guideUnlockPlan.findIndex(item =>
    normalizePageName(item.page) === currentPage
  );
  if (currentIndex < 0) return;

  const guide = document.createElement("section");
  guide.className = "archiveReadingGuide";
  const currentItem = guideUnlockPlan[currentIndex];

  // Separate Ziele: Die nächste Episode ist nicht derselbe Leseschritt
  // wie der optionale Aktennachtrag.
  const episodeLinks = {
    "kapitel/kapitel_2/kapitel_2_episode_1": {
      next: "kapitel/kapitel_2/kapitel_2_episode_2",
      addendum: 1
    },
    "kapitel/kapitel_2/kapitel_2_episode_2": {
      next: "kapitel/kapitel_2/kapitel_2_episode_3",
      addendum: 2
    },
    "kapitel/kapitel_2/kapitel_2_episode_3": {
      next: "kapitel/kapitel_2/kapitel_2_episode_4",
      addendum: 3
    },
    "kapitel/kapitel_2/kapitel_2_episode_4": {
      next: "kapitel/kapitel_2/kapitel_2_episode_5",
      addendum: 4
    },
    "kapitel/kapitel_2/kapitel_2_episode_5": {
      next: "kapitel/kapitel_2/kapitel_2_episode_6",
      addendum: 5
    }
  };
  const bruderschaftPage = "personenarchiv/die_bruderschaft_von_thar'ghul";
  const special = episodeLinks[currentPage];

  function makeButton(item, label, addendumNumber = null) {
    const allowed = currentUser.level >= item.level;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "archiveReadingGuideButton";
    button.dataset.level = String(item.level);
    button.disabled = !allowed;
    button.textContent = allowed
      ? label
      : `${label} · GESPERRT (LEVEL ${item.level})`;
    if (allowed) {
      button.addEventListener("click", async () => {
        await openArchivePage(item.page, button);
        // Nach dem Laden direkt die gewünschte freigegebene Aufzeichnung öffnen.
        if (addendumNumber !== null) {
          const details = contentArea.querySelectorAll(
            "details.mindArchiveAddendum[data-reveal-level]"
          )[addendumNumber - 1];
          if (details && currentUser.level >= Number(details.dataset.revealLevel)) {
            details.open = true;
            details.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
      });
    }
    return button;
  }

  function findItem(page, level = null) {
    return guideUnlockPlan.find(item =>
      normalizePageName(item.page) === page &&
      (level === null || item.level === level)
    );
  }

  if (special) {
    guide.classList.add("archiveReadingGuideUnlocked");
    guide.innerHTML = `
      <div class="archiveReadingGuideLabel">ARCHIV-LEITFADEN</div>
      <div class="archiveReadingGuideProgress">&#10003; ${escapeHtml(currentItem.title)} ABGESCHLOSSEN</div>
      <div class="archiveReadingGuideNext">WIE MÖCHTEST DU FORTFAHREN?</div>
    `;
    const buttons = document.createElement("div");
    buttons.style.display = "flex";
    buttons.style.flexWrap = "wrap";
    buttons.style.gap = "12px";
    buttons.style.marginTop = "16px";

    if (special.next) {
      const nextEpisode = findItem(special.next);
      if (nextEpisode) buttons.append(makeButton(nextEpisode, `WEITER ZU: ${nextEpisode.title}`));
    } else {
      const note = document.createElement("p");
      note.textContent = "Die nächste Episode ist noch nicht im Archiv erfasst.";
      guide.append(note);
    }
const addendumInformation = {
  1: { level: 10, title: "I - DER ERSTE RUF" },
  2: { level: 11, title: "II - DIE FRAGE NACH DEM TOD" },
  3: { level: 12, title: "III - DER GEFANGENE" },
  4: { level: 13, title: "IV - JENSEITS DES SCHLEIERS" },
  5: { level: 15, title: "V - UNTER BRÜDERN" }
};

const info = addendumInformation[special.addendum];

if (info) {
  const addendum = findItem(bruderschaftPage, info.level);

  if (addendum) {
    buttons.prepend(
      makeButton(
        addendum,
        "ZUM AKTENNACHTRAG: AUFZEICHNUNG " +
        info.title +
        "\n(GESPRÄCH ZWISCHEN KON'DOR UND DEM OBERSTEN DER BRUDERSCHAFT)",
        special.addendum
      )
    );
  }
}


    guide.append(buttons);
    contentArea.append(guide);
    return;
  }

  // Bruderschaftsakte: der normale Archiv-Leitfaden führt zur nächsten
  // Akte der ursprünglichen Lesereihenfolge. Die Rückkehr-Buttons
  // innerhalb der Aufzeichnungen bleiben davon unabhängig.
  // Normale Akten: den nächsten anderen Seitenpfad auswählen.
  const nextItem = guideUnlockPlan.slice(currentIndex + 1).find(item =>
    normalizePageName(item.page) !== currentPage
  );
  if (!nextItem) {
    guide.classList.add("archiveReadingGuideComplete");
    guide.innerHTML = `
      <div class="archiveReadingGuideLabel">ARCHIV-LEITFADEN</div>
      <div class="archiveReadingGuideTitle">AKTUELLER ARCHIVSTAND ABGESCHLOSSEN</div>
      <div class="archiveReadingGuideText">Weitere Akten folgen.</div>
    `;
  } else {
    guide.classList.add(currentUser.level >= nextItem.level
      ? "archiveReadingGuideUnlocked" : "archiveReadingGuideLocked");
    guide.innerHTML = `
      <div class="archiveReadingGuideLabel">ARCHIV-LEITFADEN</div>
      <div class="archiveReadingGuideProgress">&#10003; ${escapeHtml(currentItem.title)} ABGESCHLOSSEN</div>
      <div class="archiveReadingGuideNext">ALS NÄCHSTES</div>
      <div class="archiveReadingGuideType">${escapeHtml(nextItem.type)} · LEVEL ${nextItem.level}</div>
      <div class="archiveReadingGuideTitle">${escapeHtml(nextItem.title)}</div>
    `;
    guide.append(makeButton(nextItem, "NÄCHSTE AKTE ÖFFNEN"));
  }
  contentArea.append(guide);
}

/* =====================================================
   FREIGABEKACHEL ERSTELLEN
===================================================== */

function createHomeUnlockCard(
  archiveItem,
  isNewUnlock = false
) {
  const button =
    document.createElement("button");

  button.type =
    "button";

  button.className =
    "homeUnlockCard";

  if (isNewUnlock) {
    button.classList.add(
      "homeUnlockCardNew"
    );
  }

  button.dataset.level =
    archiveItem.level;

  button.dataset.openPage =
    archiveItem.page;

  button.innerHTML = `
    <span class="homeUnlockCardLevel">
      LEVEL ${archiveItem.level}
    </span>

    <span class="homeUnlockCardType">
      ${escapeHtml(archiveItem.type)}
    </span>

    <span class="homeUnlockCardTitle">
      ${escapeHtml(archiveItem.title)}
    </span>

    <span class="homeUnlockCardStatus">
      &#10003; FREIGESCHALTET &middot; &Ouml;FFNEN
    </span>
  `;

  button.addEventListener(
    "click",
    () => {
      openArchivePage(
        archiveItem.page,
        button
      );
    }
  );

  return button;
}


/* =====================================================
   HOME-FREIGABEN ANZEIGEN
===================================================== */

function updateHomeUnlockOverview() {
  // Zeigt genau die letzte durch das Benutzerlevel erreichbare Akte.
  const newUnlockPanel = document.querySelector("[data-new-unlock-panel]");
  const newUnlockHeadline = document.querySelector("[data-new-unlock-headline]");
  const newUnlockText = document.querySelector("[data-new-unlock-text]");
  const newUnlockList = document.querySelector("[data-new-unlock-list]");
  const allUnlockList = document.querySelector("[data-all-unlock-list]");

  if (!newUnlockPanel || !newUnlockList) return;

  // Alte Gesamtliste bleibt für die Zugriffsprüfung unberührt,
  // wird auf der Startseite aber nicht mehr angezeigt.
  if (allUnlockList) {
    allUnlockList.replaceChildren();
    allUnlockList.hidden = true;
    const oldSection = allUnlockList.closest("section");
    if (oldSection && oldSection !== newUnlockPanel &&
        !oldSection.contains(newUnlockPanel)) {
      oldSection.hidden = true;
    }
  }

  const availableItems = archiveUnlockPlan.filter(item =>
    currentUser.level >= Number(item.level)
  );
  newUnlockList.replaceChildren();

  if (!availableItems.length) {
    newUnlockPanel.hidden = true;
    return;
  }

  // Höchste freigeschaltete Stufe; bei Gleichstand die letzte Akte im Plan.
  const latest = availableItems.reduce((best, item) =>
    !best || Number(item.level) >= Number(best.level) ? item : best, null
  );

  if (newUnlockHeadline) {
    newUnlockHeadline.textContent = "ZULETZT FREIGESCHALTETE ARCHIVAKTE";
  }
  if (newUnlockText) {
    newUnlockText.textContent = `LEVEL ${latest.level} · ${latest.type}`;
  }
  newUnlockList.append(createHomeUnlockCard(latest, true));
  newUnlockPanel.hidden = false;
}

/* =====================================================
   BEGRÜSSUNG BEIM ERSTEN BESUCH
===================================================== */

function showFirstVisitWelcome() {
  const userStorageName =
    String(currentUser.name || "gast")
      .toLowerCase()
      .replace(
        /[^a-z0-9äöüß_-]/g,
        "_"
      );

  const storageKey =
    `mind_welcome_seen_${userStorageName}`;

  try {
    if (
      sessionStorage.getItem(storageKey) ===
      "true"
    ) {
      return;
    }
  } catch (error) {
    console.warn(
      "Begrüßungsstatus konnte nicht geladen werden.",
      error
    );
  }

  const welcomeScreen =
    document.createElement("div");

  welcomeScreen.className =
    "firstVisitWelcome";

  welcomeScreen.innerHTML = `
    <section class="firstVisitWelcomePanel">

      <div class="firstVisitWelcomeLabel">
        M.I.N.D. ARCHIVSYSTEM
      </div>

      <h2 class="firstVisitWelcomeTitle">
        WILLKOMMEN IM M.I.N.D.-ARCHIV
      </h2>

      <div class="firstVisitWelcomeText">
        <p>
          Auf der Startseite findest du deine freigeschalteten Archivakten.
          Weiter unten findest du alle Archivbereiche, die für deine Sicherheitsstufe freigeschaltet sind.
          Wenn du oben auf das Haus klickst, kommst du immer auf die Starseite zurück.
        </p>
        <p>
          Angefangen mit dem Prolog führt dich der Leitfaden, der sich am Ende jeder Akte befindet, durch das Archiv.
          Du kannst dich aber auch selbst durch die Akten durcharbeiten. Sofern du die Akten freigeschaltet hast. 
          Du schaltest sie frei, indem du weitere Kanalpunkte einlöst.
        </p>
        <p>
          Wenn du möchtest, kannst du oben die atmosphärische Archivmusik aktivieren.
        </p>
        <p>
          Auf der Startseite findest du weiter unten die Nachrichtenfunktion. Dort kann du Fragen, Fehler oder Meinung hinterlassen wenn du magst.
        </p>
        <p>
          Viel Spaß beim Entdecken.
        </p>

      </div>

      <button
        class="firstVisitWelcomeButton"
        type="button"
      >
        ARCHIV BETRETEN
      </button>

    </section>
  `;

  document.body.append(
    welcomeScreen
  );

  const welcomeButton =
    welcomeScreen.querySelector(
      ".firstVisitWelcomeButton"
    );

  welcomeButton.addEventListener(
    "click",
    () => {
      try {
        sessionStorage.setItem(
          storageKey,
          "true"
        );
      } catch (error) {
        console.warn(
          "Begrüßungsstatus konnte nicht gespeichert werden.",
          error
        );
      }

      welcomeScreen.classList.add(
        "firstVisitWelcomeClosing"
      );

      setTimeout(
        () => {
          welcomeScreen.remove();
        },
        400
      );
    }
  );
}

    async function showHome() {
      clearActiveButtons();

      await loadPage(
        "data/home.html"
      );
    }


    /* =====================================================
       AKTE \u00D6FFNEN
    ===================================================== */

    async function openArchivePage(
      pageName,
      sourceElement = null
    ) {
      const normalizedPage =
        normalizePageName(
          pageName
        );

      if (!normalizedPage) {
        return;
      }

      const matchingMenuButton =
        findMenuButton(
          normalizedPage
        );

      const requiredLevel =
        sourceElement?.dataset.level
          ? getRequiredLevel(
              sourceElement
            )
          : matchingMenuButton
            ? getRequiredLevel(
                matchingMenuButton
              )
            : 999;

      if (
        currentUser.level <
        requiredLevel
      ) {
        activateMenuButton(
          normalizedPage
        );

        showLockedContent(
          sourceElement
            ?.textContent
            .trim() ||

          matchingMenuButton
            ?.textContent
            .trim() ||

          normalizedPage,

          requiredLevel
        );

        return;
      }

      activateMenuButton(
        normalizedPage
      );

      const filePath =
        createFilePath(
          normalizedPage
        );

      await loadPage(
        filePath
      );
    }


    function findMenuButton(
      pageName
    ) {
      const normalizedPage =
        normalizePageName(
          pageName
        );

      return menuButtons.find(
        button => {
          return (
            normalizePageName(
              button.dataset.page
            ) === normalizedPage
          );
        }
      );
    }


    function getRequiredLevel(
      element
    ) {
      const level =
        Number(
          element?.dataset.level
        );

      return Number.isFinite(level)
        ? level
        : 999;
    }


    /* =====================================================
       GESPERRTE AKTE
    ===================================================== */

    function showLockedContent(
      name,
      requiredLevel
    ) {
      if (!contentArea) {
        return;
      }

      contentArea.innerHTML = `
        <div class="lockedScreen">

          <div class="lockedPanel">

            <div class="lockedIcon">
              \u{1F512}
            </div>

            <div class="lockedTitle">
              ZUGRIFF VERWEIGERT
            </div>

            <div class="lockedText">

              ${escapeHtml(name)}

              <br><br>

              AKTUELLER RANG:
              ${currentUser.rank}

              <br>

              AKTUELLES LEVEL:
              ${currentUser.level}

              <br><br>

              BEN\u00D6TIGTER RANG:
              ${getRankName(requiredLevel)}

              <br>

              BEN\u00D6TIGTES LEVEL:
              ${requiredLevel}

              <br><br>

              DIESE ARCHIVAKTE WURDE
              NOCH NICHT ENTSCHL\u00DCSSELT.

            </div>

          </div>

        </div>
      `;

      /* Auch bei gesperrten Akten zum Inhaltsbereich springen */
      scrollToContentOnMobile();
    }


    /* =====================================================
       DATEIFEHLER
    ===================================================== */

    function showFileError(
      filePath
    ) {
      if (!contentArea) {
        return;
      }

      contentArea.innerHTML = `
        <div class="lockedScreen">

          <div class="lockedPanel">

            <div class="lockedIcon">
              \u26A0
            </div>

            <div class="lockedTitle">
              DATEIFEHLER
            </div>

            <div class="lockedText">

              DIE ARCHIVDATEI KONNTE
              NICHT GELADEN WERDEN.

              <br><br>

              ${escapeHtml(filePath)}

              <br><br>

              PR\u00DCFE DEN DATEINAMEN,
              DIE ENDUNG .HTML UND
              DEN ORDNERPFAD.

            </div>

          </div>

        </div>
      `;
    }


    /* =====================================================
       KN\u00D6PFE INNERHALB GELADENER SEITEN
    ===================================================== */

    function connectPageButtons() {
      const pageLinks =
        document.querySelectorAll(
          "[data-open-page]"
        );

      pageLinks.forEach(
        button => {
          button.addEventListener(
            "click",
            () => {
              openArchivePage(
                button.dataset.openPage,
                button
              );
            }
          );
        }
      );
    }


    function updatePageTileAccess() {
      const pageLinks =
        document.querySelectorAll(
          "[data-open-page]"
        );

      pageLinks.forEach(
        element => {
          const requiredLevel =
            getRequiredLevel(
              element
            );

          const hasAccess =
            currentUser.level >=
            requiredLevel;

          element.classList.toggle(
            "lockedTile",
            !hasAccess
          );

          element.classList.toggle(
            "unlockedTile",
            hasAccess
          );

          const statusElement =
            element.querySelector(
              ".archiveCategoryStatus, .maskOverviewStatus"
            );

          if (statusElement) {
            const individualText =
              statusElement.dataset.openText ||
              statusElement.textContent.trim();

            statusElement.dataset.openText =
              individualText;

            statusElement.textContent =
              hasAccess
              ? individualText
              : `ZUGRIFF GESPERRT \u00B7 LEVEL ${requiredLevel} BEN\u00D6TIGT`;
          }
        }
      );
    }


    /* =====================================================
       LINKES MEN\u00DC
    ===================================================== */

    menuButtons.forEach(
      button => {
        button.addEventListener(
          "click",
          () => {
            openArchivePage(
              button.dataset.page,
              button
            );
          }
        );
      }
    );


    /* =====================================================
       HOME-BUTTON
    ===================================================== */

    if (homeButton) {
      homeButton.addEventListener(
        "click",
        showHome
      );
    }


    /* =====================================================
       HILFSFUNKTIONEN
    ===================================================== */

    function capitalizeWord(
      word
    ) {
      if (!word) {
        return "";
      }

      return (
        word
          .charAt(0)
          .toUpperCase() +

        word.slice(1)
      );
    }


    function escapeHtml(
      value
    ) {
      return String(value)
        .replaceAll(
          "&",
          "&amp;"
        )
        .replaceAll(
          "<",
          "&lt;"
        )
        .replaceAll(
          ">",
          "&gt;"
        )
        .replaceAll(
          '"',
          "&quot;"
        )
        .replaceAll(
          "'",
          "&#039;"
        );
    }


    /* =====================================================
       SYSTEM STARTEN
    ===================================================== */

    loadAccessCode();
    startBootSequence();
  }
);
