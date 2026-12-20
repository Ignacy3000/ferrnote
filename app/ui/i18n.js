// Ferrnote – tłumaczenie interfejsu (polski → angielski).
// Interfejs jest pisany po polsku; po wybraniu angielskiego ten plik podmienia teksty w drzewie DOM
// (słownik dokładnych tekstów + reguły dla tekstów z liczbami i datami) i pilnuje nowo dodanych elementów.
(() => {
  let lang = "pl";
  try { lang = localStorage.getItem("ferrnote.lang") || "pl"; } catch (e) {}
  window.LANG = lang;

  const EN = {
    // ── nawigacja i ogólne
    "Dziś": "Today", "Dzisiaj": "Today", "Kalendarz": "Calendar", "Przypomnienia": "Reminders", "Zapiski": "Notes", "Szkoła": "School",
    "Dzwonki": "Ringtones", "Ustawienia": "Settings", "Szukaj…": "Search…", "Szukaj w zapiskach…": "Search notes…",
    "Anuluj": "Cancel", "Zapisz": "Save", "Usuń": "Delete", "Edytuj": "Edit", "Dodaj": "Add", "Zamknij": "Close", "Przełącz": "Switch",
    "Odśwież": "Refresh", "Sprawdź": "Check", "Spróbuj ponownie": "Try again", "Wszystko": "All", "Wszystkie": "All", "albo": "or",
    "Minimalizuj": "Minimize", "Maksymalizuj": "Maximize", "Zakończ aplikację": "Quit app", "Otwórz Ferrnote": "Open Ferrnote",
    "Zapisane": "Saved", "Zapisane ✓": "Saved ✓", "Zapisuję…": "Saving…", "Sprawdzam…": "Checking…", "Pisz…": "Type…",
    "Nowe": "New", "Raz": "Once", "Do": "To", "Od": "From", "Inne": "Other", "Historia": "History", "System": "System",
    "Tej operacji nie można cofnąć.": "This can't be undone.", "dni": "days", "dziś": "today", "jutro": "tomorrow", "pojutrze": "the day after tomorrow", "Jutro": "Tomorrow", "Pojutrze": "The day after tomorrow",
    "tydzień": "week", "za tydzień": "in a week", "min": "min", "wyłączone": "off", "Wyłączone": "Off", "zakończone": "finished",

    // ── ekran Dziś
    "Dzień dobry": "Good morning", "Miłego popołudnia": "Good afternoon", "Dobry wieczór": "Good evening", "Dobrej nocy": "Good night",
    "Notatka na dziś": "Today's note", "Notatka dnia": "Note of the day", "Co dziś ważnego? Plany, myśli, rzeczy do zapamiętania…": "What matters today? Plans, thoughts, things to remember…",
    "Nadchodzące": "Upcoming", "Następny dzwonek": "Next ring", "Brak zaplanowanych": "Nothing scheduled", "Dziś ważny dzień": "Important day today",
    "Ważny dzień": "Important day", "✦ ważny dzień": "✦ important day", "Odhacz": "Tick off", "Odhaczone – przypomni się następnym razem ✦": "Ticked off – it will remind you next time ✦",
    "Dzień w pigułce": "Day at a glance", "Ciekawostka dnia": "Fun fact of the day", "Ciekawostka": "Fun fact", "Cytat dnia": "Quote of the day",
    "❝ Cytat dnia": "❝ Quote of the day", "Imieniny": "Name days (Poland)", "Ten dzień w historii": "This day in history", "Źródło: Wikipedia": "Source: Wikipedia",
    "Z Wikipedii, potrzebny internet": "From Wikipedia, needs internet", "Codziennie inna": "Different every day",
    "Brak danych – sprawdź połączenie z internetem": "No data – check your internet connection", "Ekran Dziś": "Today screen",
    "Zapowiedzi": "Heads-up", "Zapowiedzi wyłączone": "Heads-up off", "Lekcje dziś": "Today's lessons", "Brak lekcji": "No lessons",
    "Przypięte zapiski": "Pinned notes", "Ferrnote działa w tle i pilnuje Twoich dzwonków.": "Ferrnote runs in the background and looks after your ringtones.",

    // ── kalendarz
    "Miesiąc": "Month", "Rok": "Year", "Notatka": "Note", "Zapisz coś na ten dzień…": "Write something for this day…", "Dodaj przypomnienie": "Add reminder",
    "Dni wolne od pracy": "Public holidays", "Okazje rodzinne": "Family occasions", "Inne popularne dni": "Other popular days", "Szkolne": "School",

    // ── przypomnienia
    "Nowe przypomnienie": "New reminder", "Edytuj przypomnienie": "Edit reminder", "Przypomnienie": "Reminder", "Tytuł": "Title", "Nazwa": "Name",
    "Nazwa, np. Urodziny Ani": "Name, e.g. Anna's birthday", "Szczegóły (opcjonalnie)": "Details (optional)", "Data": "Date", "O której": "Time", "Godzina": "Time",
    "Powtarzanie": "Repeat", "Jednorazowe": "One-time", "Jednorazowo": "Once", "Codziennie": "Daily", "Codzienne": "Daily", "Co tydzień": "Weekly",
    "Co miesiąc": "Monthly", "Co roku": "Yearly", "Co rok": "Yearly", "Kolor": "Colour", "Melodia": "Melody", "Dzwonek": "Ringtone", "Z dzwonkiem": "With ringtone",
    "Ciche powiadomienie": "Silent notification", "Tylko ciche powiadomienie": "Silent notification only", "🔕 ciche": "🔕 silent",
    "Wyłączone = ciche powiadomienie": "Off = silent notification", "Zadzwoni i będzie dzwonić, dopóki nie wyłączysz": "It will ring until you turn it off",
    "W ten dzień przypomina przy każdym włączeniu telefonu, aż odhaczysz": "On that day it reminds you every time you turn on your phone, until you tick it off",
    "Dodano przypomnienie ✦": "Reminder added ✦", "Usunięto przypomnienie": "Reminder deleted", "Przypomnienie wyłączone": "Reminder turned off",
    "Przypomnienie włączone": "Reminder turned on", "Włącz / wyłącz": "On / off", "Odsłuchaj": "Listen", "Testuj": "Test", "Testuj dzwonek": "Test ringtone",
    "Zadzwoni testowe przypomnienie": "A test reminder will ring", "Jednorazowe, codzienne i coroczne – z własnym dzwonkiem.": "One-time, daily and yearly – with your own ringtone.",
    "Ikona: emoji albo kreska": "Icon: emoji or bar", "— Kreska": "— Bar", "lub wpisz / wklej emoji": "or type / paste an emoji", "Podpowiedź:": "Suggestion:",
    "Podpowiedź": "Suggestion", "użyj": "use", "Własna głośność": "Custom volume", "Okazje": "Occasions", "Zdrowie": "Health", "Szkoła i praca": "School & work",
    "Dom": "Home", "Pieniądze": "Money", "Podróże": "Travel", "Rozrywka": "Fun",

    // ── zapiski
    "Zapisek": "Note", "Nowy zapisek": "New note", "Przypięty": "Pinned", "Przypnij": "Pin", "Usunąć zapisek?": "Delete this note?", "Usunięto zapisek": "Note deleted",
    "Listy, pomysły, rzeczy do zapamiętania.": "Lists, ideas, things to remember.",

    // ── szkoła / Librus
    "Librus": "Librus", "Połącz z Librusem": "Connect to Librus", "Rozłącz": "Disconnect", "Rozłączyć Librusa?": "Disconnect Librus?", "Rozłączono Librusa": "Librus disconnected",
    "Połączono z Librusem ✦": "Connected to Librus ✦", "Łączę z Librusem…": "Connecting to Librus…", "Pobieram z Librusa…": "Downloading from Librus…", "Librus aktualny ✦": "Librus up to date ✦",
    "Login Librusa (np. 1234567u)": "Librus login (e.g. 1234567u)", "Hasło do Librusa": "Librus password", "Plan lekcji": "Timetable",
    "Plan lekcji, sprawdziany i zadania znikną z Ferrnote.": "Your timetable, tests and homework will disappear from Ferrnote.",
    "Sprawdziany i kartkówki": "Tests and quizzes", "Zadania domowe": "Homework", "Zadanie domowe": "Homework", "Sprawdzian": "Test", "Kartkówka": "Quiz", "Odwołana": "Cancelled",
    "Z Librusa": "From Librus", "SPR": "TEST", "ZAD": "HW",
    "Sprawdziany, zadania domowe i plan lekcji pojawią się w kalendarzu i na ekranie Dziś. Login i hasło do Librusa Synergia zostają tylko na tym urządzeniu.": "Tests, homework and your timetable will appear in the calendar and on the Today screen. Your Librus Synergia login and password stay on this device only.",
    "Żadnych sprawdzianów ani zadań w najbliższych dniach.": "No tests or homework in the next few days.", "W planie nic nie ma na najbliższe dni.": "Nothing in the timetable for the next few days.",
    "Przypominaj dzień wcześniej": "Remind me a day before", "O sprawdzianach i zadaniach na jutro": "About tests and homework due tomorrow",

    // ── dzwonki
    "Melodie": "Melodies", "Wbudowany": "Built-in", "Własny plik": "Own file", "Dodaj własny": "Add your own", "Domyślny": "Default", "Ustaw jako domyślny": "Set as default",
    "Ustawiono domyślny dzwonek": "Default ringtone set", "Usunąć ten dźwięk?": "Delete this sound?", "Usunięto dźwięk": "Sound deleted",
    "Przypomnienia z tym dźwiękiem przejdą na domyślny.": "Reminders using this sound will switch to the default one.",
    "Wbudowane melodie i Twoje własne pliki (mp3, wav, ogg, flac).": "Built-in melodies and your own files (mp3, wav, ogg, flac).",
    "Odsłuchaj i wybierz domyślną": "Listen and choose the default", "Wybierz fragment i głośność": "Choose the part and volume",
    "Fragment i głośność": "Part and volume", "Nowy dzwonek – wybierz fragment": "New ringtone – choose the part", "Fragment": "Part",
    "– przeciągnij uchwyty albo zaznacz myszką": "– drag the handles or select with the mouse", "Odsłuchaj fragment": "Play part", "Zatrzymaj": "Stop",
    "Cały utwór": "Whole track", "Głośność tego dźwięku": "Volume of this sound", "Długość": "Length", "Wczytuję falę dźwięku…": "Loading waveform…",
    "Mnożona przez głośność z ustawień lub przypomnienia. Fragment powtarza się, dopóki nie wyłączysz dzwonka.": "Multiplied by the volume from settings or the reminder. The part repeats until you turn the ringtone off.",
    "Zapisano dzwonek ♪": "Ringtone saved ♪", "Kryształ": "Crystal", "Iskra": "Spark", "Echo": "Echo", "Puls": "Pulse", "Poranek": "Morning", "Luz": "Chill",
    "Dla wszystkich dzwonków": "For all ringtones", "Głośność": "Volume", "Czas dzwonienia": "Ringing time", "Jak długo grać, zanim ucichnie": "How long to play before it goes quiet",
    "Drzemka": "Snooze", "Przycisk „Odłóż” w oknie dzwonka": "The “Snooze” button in the ringtone window", "Wycisz": "Mute", "Wyłącz": "Turn off",
    "Ferrnote – dzwonek": "Ferrnote – ringtone", "Ferrnote · przypomnienie": "Ferrnote · reminder",

    // ── ustawienia
    "Konto i synchronizacja": "Account & sync", "Bez konta": "No account", "Bez konta · zaloguj się": "No account · sign in", "Notatki tylko na tym urządzeniu": "Notes only on this device",
    "Zaloguj przez Google": "Sign in with Google", "Zaloguj": "Sign in", "Załóż konto": "Create account", "Wyloguj": "Sign out", "Wylogować się?": "Sign out?",
    "E-mail": "E-mail", "Hasło (min. 6 znaków)": "Password (min. 6 characters)", "Hasło musi mieć co najmniej 6 znaków": "Password must have at least 6 characters",
    "Nie pamiętam hasła": "Forgot password", "Wpisz e-mail, a wyślę link do zmiany hasła": "Enter your e-mail and I'll send a password reset link",
    "Wysłano link do zmiany hasła": "Password reset link sent", "Sprawdź skrzynkę i kliknij link potwierdzający, potem zaloguj się": "Check your inbox and click the confirmation link, then sign in",
    "Loguję…": "Signing in…", "Zakładam…": "Creating…", "Czekam na przeglądarkę…": "Waiting for the browser…", "Zalogowano": "Signed in", "Połączono z Google": "Connected to Google",
    "Logowanie niedostępne": "Sign-in unavailable", "Ta wersja nie ma jeszcze skonfigurowanych kont.": "This version doesn't have accounts set up yet.",
    "Synchronizuj": "Sync", "Synchronizuję…": "Syncing…", "Błąd synchronizacji": "Sync error", "Gotowe do synchronizacji": "Ready to sync", "Szybsza synchronizacja": "Faster sync",
    "Pobrano zmiany z innego urządzenia ✦": "Changes downloaded from another device ✦", "Przełączono konto": "Account switched", "Usuń z tego urządzenia": "Remove from this device",
    "Usunąć konto z tego urządzenia?": "Remove this account from this device?", "Notatki tego konta znikną z urządzenia, ale zostaną w chmurze.": "This account's notes will disappear from the device but stay in the cloud.",
    "Notatki tego konta zostaną w chmurze. Na urządzeniu wrócisz do danych bez konta.": "This account's notes will stay in the cloud. On this device you'll go back to the no-account data.",
    "Każde konto ma własne notatki, przypomnienia i Librusa. Po zalogowaniu wszystko synchronizuje się między urządzeniami.": "Each account has its own notes, reminders and Librus. Once signed in, everything syncs between devices.",
    "Ktoś inny na tym urządzeniu? Wyloguj się – jego konto będzie miało osobne notatki.": "Someone else on this device? Sign out – their account will have separate notes.",
    "Konto założone": "Account created", "Nick": "Nickname", "Jak mamy się do Ciebie zwracać?": "What should we call you?", "Zmień zdjęcie": "Change photo",
    "Kliknij Zapisz, żeby ustawić zdjęcie": "Click Save to set the photo", "Nie udało się wczytać zdjęcia": "Couldn't load the photo", "Zapisano profil ✦": "Profile saved ✦",
    "Wygląd": "Appearance", "Motyw": "Theme", "Ciemny": "Dark", "Jasny": "Light", "Jak w systemie": "System",
    "Motyw jest wspólny dla konta – zmieni się też na Twoich innych urządzeniach.": "The theme is shared by the account – it will change on your other devices too.",
    "Ferrnote": "Ferrnote", "Ocean": "Ocean", "Las": "Forest", "Zachód słońca": "Sunset", "Wiśnia": "Cherry", "Zorza": "Aurora", "Neon": "Neon", "Grafit": "Graphite", "Złoto": "Gold", "Księżniczka": "Princess",
    "Efekty w tle": "Background effects", "Według pogody": "By weather", "Śnieg": "Snow", "Deszcz": "Rain", "Kwiatki": "Flowers", "Serduszka": "Hearts", "Liście": "Leaves", "Gwiazdki": "Stars",
    "Intensywność": "Intensity", "Możesz zaznaczyć kilka": "You can pick several", "Możesz zaznaczyć kilka naraz, np. śnieg i gwiazdki. Efekty uciekają przed kursorem i palcem.": "You can pick several at once, e.g. snow and stars. Effects run away from your cursor and finger.",
    "„Według pogody” używa lokalizacji urządzenia: śnieg i deszcz pojawiają się tylko wtedy, gdy naprawdę pada.": "“By weather” uses your device's location: snow and rain only appear when it's really falling.",
    "Efekty są wyłączone, bo włączone jest ograniczenie animacji.": "Effects are off because reduced motion is on.", "📍 Sprawdzam pogodę…": "📍 Checking the weather…",
    "Teraz u Ciebie:": "Right now near you:", "pada śnieg": "it's snowing", "pada deszcz": "it's raining", "nic nie pada": "nothing's falling",
    "Bezchmurnie": "Clear", "Pochmurno": "Cloudy", "Mgła": "Fog", "Mżawka": "Drizzle", "Burza": "Storm",
    "Brak zgody na lokalizację – zezwól w ustawieniach systemu.": "No location permission – allow it in system settings.",
    "Nie udało się ustalić lokalizacji (włącz usługi lokalizacji).": "Couldn't find your location (turn on location services).", "To urządzenie nie udostępnia lokalizacji.": "This device doesn't provide location.",
    "Aplikacja": "App", "Uruchamiaj z Windowsem": "Start with Windows", "Startuje po cichu w zasobniku po włączeniu komputera": "Starts quietly in the tray when you turn on the computer",
    "Zamykaj do zasobnika": "Close to tray", "Zamknij do zasobnika": "Close to tray", "Krzyżyk chowa okno, dzwonki dalej działają": "The X hides the window, ringtones keep working",
    "Powiadomienia Windows": "Windows notifications", "Dymek w rogu ekranu przy każdym przypomnieniu": "A bubble in the corner of the screen for every reminder",
    "Ogranicz animacje": "Reduce motion", "Wyłącza przejścia i ruch w tle": "Turns off transitions and background motion", "Dźwięki interfejsu": "Interface sounds",
    "Dźwięki przejść i kliknięć": "Transition and click sounds", "Delikatne „szuu” przy przełączaniu i kliknięcia przycisków": "A soft “whoosh” when switching and button clicks",
    "Głośność dźwięków": "Sound volume", "Niezależna od dzwonków": "Independent of ringtones", "Uprawnienia": "Permissions", "Powiadomienia i dokładne budziki": "Notifications and exact alarms",
    "Święta w kalendarzu": "Holidays in the calendar", "Wielkanoc, Boże Narodzenie, Wigilia, 11 listopada… – na czerwono": "Easter, Christmas, Christmas Eve, 11 November… – in red",
    "Dzień Matki, Ojca, Babci, Dziadka, Dziecka": "Mother's, Father's, Grandma's, Grandpa's, Children's Day", "Walentynki, Tłusty czwartek, Andrzejki, Mikołajki, Sylwester…": "Valentine's Day, Fat Thursday, St Andrew's Eve, St Nicholas Day, New Year's Eve…",
    "Ferie, przerwy świąteczne, wakacje, początek i koniec roku": "Winter break, holiday breaks, summer holidays, start and end of the school year",
    "Województwo": "Province", "Od niego zależą terminy ferii": "Winter break dates depend on it", "Zapisano województwo": "Province saved",
    "Urodziny, imieniny, rocznice": "Birthdays, name days, anniversaries", "Rozpoznawane po nazwie przypomnienia, np. „Urodziny Ani”": "Recognised by the reminder name, e.g. “Anna's birthday”",
    "Okazje z prezentem": "Occasions with a gift", "Dzień Matki, Ojca, Babci, Walentynki, Mikołajki…": "Mother's, Father's, Grandma's Day, Valentine's Day, St Nicholas Day…", "Ile wcześniej": "How early",
    "Sprawdź aktualizacje": "Check for updates", "Nowa wersja": "New version", "Aktualizuj": "Update", "Kliknij, żeby zaktualizować": "Click to update",
    "Wszystko aktualne": "Everything up to date", "Uruchamiam ponownie…": "Restarting…", "Nie udało się sprawdzić:": "Couldn't check:",
    "Zezwól Ferrnote na instalowanie aplikacji i kliknij jeszcze raz": "Allow Ferrnote to install apps and click again",
    "Notatki, kalendarz roku, coroczne przypomnienia i dzwonki. Napisane w Rust.": "Notes, a year calendar, yearly reminders and ringtones. Written in Rust.",
    "Zapisano ustawienia": "Settings saved", "Zapisano zmiany": "Changes saved", "Zapisano ✦": "Saved ✦", "Język": "Language",
    "Język aplikacji": "App language", "Polski": "Polski", "English": "English",

    // ── komunikaty z aplikacji (błędy)
    "Zły e-mail lub hasło": "Wrong e-mail or password", "Konto z tym e-mailem już istnieje – zaloguj się": "An account with this e-mail already exists – sign in",
    "Potwierdź adres e-mail – kliknij link w wiadomości od Ferrnote": "Confirm your e-mail – click the link in the message from Ferrnote", "Hasło jest za krótkie": "The password is too short",
    "Za dużo prób – spróbuj za kilka minut": "Too many attempts – try again in a few minutes", "Librus: zły login lub hasło": "Librus: wrong login or password",
    "Librus: za dużo prób, spróbuj za chwilę": "Librus: too many attempts, try again in a moment", "Librus jest chwilowo niedostępny": "Librus is temporarily unavailable",
    "Test dzwonka": "Ringtone test", "Tak będzie wyglądać Twoje przypomnienie.": "This is how your reminder will look.",

    // ── święta
    "Nowy Rok": "New Year's Day", "Trzech Króli": "Epiphany", "Wielkanoc": "Easter", "Poniedziałek Wielkanocny": "Easter Monday", "Święto Pracy": "Labour Day",
    "Święto Konstytucji 3 Maja": "3 May Constitution Day", "Zielone Świątki": "Pentecost", "Boże Ciało": "Corpus Christi", "Wniebowzięcie NMP": "Assumption Day",
    "Wszystkich Świętych": "All Saints' Day", "Święto Niepodległości": "Independence Day", "Wigilia": "Christmas Eve", "Boże Narodzenie": "Christmas Day",
    "Drugi dzień świąt": "Boxing Day", "Dzień Babci": "Grandma's Day", "Dzień Dziadka": "Grandpa's Day", "Dzień Kobiet": "Women's Day", "Dzień Matki": "Mother's Day",
    "Dzień Dziecka": "Children's Day", "Dzień Ojca": "Father's Day", "Dzień Chłopaka": "Boys' Day", "Dzień Nauczyciela": "Teachers' Day", "Walentynki": "Valentine's Day",
    "Tłusty czwartek": "Fat Thursday", "Prima aprilis": "April Fools' Day", "Andrzejki": "St Andrew's Eve", "Mikołajki": "St Nicholas Day", "Sylwester": "New Year's Eve",
    "Halloween": "Halloween", "Zaduszki": "All Souls' Day", "Ferie zimowe": "Winter break", "Przerwa świąteczna": "Christmas break", "Przerwa wielkanocna": "Easter break",
    "Wakacje": "Summer holidays", "Początek roku szkolnego": "First day of school", "Koniec roku szkolnego": "Last day of school",

    // ── okno dzwonka
    "Wyłącz wszystko": "Turn all off",

    // ── Flint Studio
    "O aplikacji": "About", "Ekran startowy Flint Studio": "Flint Studio splash screen", "Logo przy uruchomieniu · wspólne dla konta": "Logo at startup · shared by the account", "od Flint Studio": "by Flint Studio", "Inne aplikacje Flint Studio": "Other Flint Studio apps",
    "Szklane powiadomienia dla Windowsa": "Glass notifications for Windows", "Szybkie wycinanie ekranu": "Fast screen snipping", "Kod na GitHubie": "Code on GitHub",
  };

  // reguły dla tekstów z liczbami i datami (daty i dni tygodnia są już angielskie – podmienia je app.js)
  const RULES = [
    [/^za (\d+) dni$/i, (m) => `in ${m[1]} days`],
    [/^Za (\d+) dni$/, (m) => `In ${m[1]} days`],
    [/^Za tydzień$/, () => "In a week"],
    [/^(\d+) dni$/, (m) => `${m[1]} days`],
    [/^1 dzień$/, () => "1 day"],
    [/^(\d+) tygodnie$/, (m) => `${m[1]} weeks`],
    [/^(\d+) min$/, (m) => `${m[1]} min`],
    [/^Odłóż (\d+) min$/, (m) => `Snooze ${m[1]} min`],
    [/^\+(\d+) więcej$/, (m) => `+${m[1]} more`],
    [/^[Dd]ziś, (.+)$/, (m) => `Today, ${m[1]}`],
    [/^Godzina (.+)$/, (m) => `At ${m[1]}`],
    [/^(\d+)\. dzień roku$/, (m) => `day ${m[1]} of the year`],
    [/^dnia (\d+)\.$/, (m) => `on day ${m[1]}`],
    [/^Nowa wersja (.+)$/, (m) => `New version ${m[1]}`],
    [/^Jest wersja (.+)$/, (m) => `Version ${m[1]} is available`],
    [/^Masz najnowszą wersję \((.+)\)$/, (m) => `You have the latest version (${m[1]})`],
    [/^Zsynchronizowano o (.+)$/, (m) => `Synced at ${m[1]}`],
    [/^Zsynchronizowano (.+)$/, (m) => `Synced ${m[1]}`],
    [/^[Aa]ktualne na (.+)$/, (m) => `Updated ${m[1]}`],
    [/^Zalogowano: (.+)$/, (m) => `Signed in: ${m[1]}`],
    [/^Konto założone: (.+)$/, (m) => `Account created: ${m[1]}`],
    [/^Usunąć „(.+)”\?$/, (m) => `Delete “${m[1]}”?`],
    [/^Motyw: (.+)$/, (m) => `Theme: ${tr(m[1])}`],
    [/^Domyślny \((.+)\)$/, (m) => `Default (${tr(m[1])})`],
    [/^Sprawdzian: (.+)$/, (m) => `Test: ${m[1]}`],
    [/^Zadanie: (.+)$/, (m) => `Homework: ${m[1]}`],
    [/^Zastępstwo$/, () => "Substitute"],
    [/^Lekcje$/, () => "Lessons"],
    [/^Ferrnote (\d[\w.]*)$/, (m) => `Ferrnote ${m[1]}`],
    [/^(Dzień dobry|Miłego popołudnia|Dobry wieczór|Dobrej nocy)(,.*)$/, (m) => EN[m[1]] + m[2]],
  ];

  const LETTER = /[A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
  function tr(t) {
    if (!t || !LETTER.test(t)) return t;
    if (Object.prototype.hasOwnProperty.call(EN, t)) return EN[t];
    for (const [re, f] of RULES) { const m = t.match(re); if (m) return f(m); }
    // przedrostek (emoji, symbol) i przyrostek (✦ ✓ ♪ …)
    const pre = t.match(/^([^A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ0-9„"(]+)(.+)$/u);
    if (pre && pre[1].trim()) { const r = tr(pre[2]); if (r !== pre[2]) return pre[1] + r; }
    const suf = t.match(/^(.+?)(\s*[✦✓♪!.…:]+)$/u);
    if (suf) { const r = tr(suf[1]); if (r !== suf[1]) return r + suf[2]; }
    // teksty złożone „A · B · C” i „A, B”
    if (t.includes(" · ")) { const parts = t.split(" · "), out = parts.map(tr); if (out.some((x, i) => x !== parts[i])) return out.join(" · "); }
    return t;
  }
  window.tr = (t) => (lang === "en" ? tr(t) : t);

  // treści użytkownika i pola tekstowe: nie tłumaczymy wnętrza (ale podpowiedź „placeholder” tak)
  const SKIP = "script,style,textarea,[contenteditable],[translate=no]";
  const NOATTR = "script,style,[translate=no]";
  function fixAttrs(n) {
    if (n.matches(NOATTR)) return;
    for (const a of ["placeholder", "title", "aria-label"]) { const v = n.getAttribute(a); if (v) { const r = tr(v.trim()); if (r !== v.trim()) n.setAttribute(a, r); } }
  }
  function translateNode(root) {
    if (lang !== "en" || !root) return;
    if (root.nodeType === 3) { if (!root.parentElement?.closest(SKIP)) fixText(root); return; }
    if (root.nodeType !== 1) return;
    if (root.closest?.(SKIP)) { fixAttrs(root); return; }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => {
        if (n.nodeType === 1 && n.matches(SKIP)) { fixAttrs(n); return NodeFilter.FILTER_REJECT; }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n = root;
    do {
      if (n.nodeType === 3) fixText(n);
      else fixAttrs(n);
    } while ((n = w.nextNode()));
  }
  function fixText(node) {
    const v = node.nodeValue, t = v.trim();
    if (!t) return;
    const r = tr(t);
    if (r !== t) node.nodeValue = v.replace(t, r);
  }

  let obs = null;
  function start() {
    translateNode(document.body);
    document.title = tr(document.title);
    obs = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "characterData") { if (!m.target.parentElement?.closest(SKIP)) fixText(m.target); }
        else for (const n of m.addedNodes) translateNode(n);
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (lang === "en") {
    document.documentElement.lang = "en";
    if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  }

  /** Zmiana języka: zapamiętaj i przeładuj interfejs. */
  window.setAppLang = (l) => {
    try { localStorage.setItem("ferrnote.lang", l); } catch (e) {}
    if (l !== lang) location.reload();
  };
  /** Wołane po wczytaniu ustawień z Rusta – gdy język w ustawieniach różni się od zapamiętanego. */
  window.syncAppLang = (l) => { l = l === "en" ? "en" : "pl"; if (l !== lang) window.setAppLang(l); };
})();
