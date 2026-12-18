# Ferrnote

Notatki na każdy dzień roku, coroczne przypomnienia, zapiski i własne dzwonki, na Windowsa i Androida. Synchronizacja przez konto Google. Napisane w Rust (Tauri 2), interfejs w ciemnym fiolecie i czerwieni z płynnymi przejściami.

## Instalacja

1. Uruchom `Ferrnote-Setup-1.0.0.exe`.
2. Windows SmartScreen może pokazać „System Windows ochronił ten komputer”, bo plik nie ma płatnego podpisu cyfrowego. Kliknij **Więcej informacji → Uruchom mimo to**.
3. Instalator nie wymaga administratora. Instaluje się do `%LOCALAPPDATA%\Programs\Ferrnote` i dodaje skrót **Ferrnote** do menu Start i na pulpit. Skrót otwiera launcher.

Wymagany jest Microsoft Edge WebView2. Windows 10 i 11 mają go wbudowanego, a jeśli go brakuje, instalator zaproponuje pobranie.

## Co potrafi

| Widok | Co robi |
|---|---|
| **Dziś** | Zegar, notatka na dziś (zapisuje się sama), dzisiejsze i nadchodzące przypomnienia, przypięte zapiski |
| **Kalendarz** | Miesiąc z wydarzeniami i notatką dnia w panelu bocznym. Widok całego roku: kliknij miesiąc, a przybliży się do niego |
| **Przypomnienia** | Jednorazowe, codzienne, co tydzień, co miesiąc, co rok (urodziny 29 lutego wypadają 28 lutego w zwykłych latach). Każde z własnym kolorem i dzwonkiem |
| **Zapiski** | Luźne notatki z kolorami, przypinaniem i wyszukiwaniem |
| **Dzwonki** | 5 wbudowanych melodii i Twoje pliki mp3, wav, ogg lub flac. Odsłuch i dźwięk domyślny |
| **Ustawienia** | Autostart z Windowsem, zamykanie do zasobnika, powiadomienia, głośność, czas dzwonienia, drzemka, ograniczenie animacji |

Kiedy przypomnienie się włącza, gra dzwonek (w pętli przez ustawiony czas), Windows pokazuje powiadomienie, a w prawym dolnym rogu otwiera się okienko z przyciskami **Odłóż** i **Wyłącz**. Aplikacja działa w zasobniku obok zegara, więc dzwoni też przy zamkniętym oknie. Jeśli komputer był wyłączony, zaległe przypomnienie zadzwoni po starcie, o ile minęło mniej niż 6 godzin.

Skróty: `Ctrl+N` to nowe przypomnienie (w Zapiskach: nowy zapisek), `Esc` zamyka okno edycji.

Dane są zapisywane w `%APPDATA%\pl.ferrnote.app\ferrnote.json`, a Twoje dźwięki w podfolderze `sounds`.

## Konta

Każda osoba ma własne konto, a każde konto ma własne notatki, przypomnienia, kalendarz i Librusa. Na jednym urządzeniu można trzymać kilka kont i przełączać się między nimi w Ustawieniach. Dane konta, z którego się wylogowano, nie są widoczne, dopóki ktoś nie zaloguje się ponownie. Za pierwszym logowaniem na urządzeniu dotychczasowe notatki trafiają do tego konta.

- **E-mail + hasło:** serwer Supabase (darmowy plan). Konfiguracja: załóż projekt na supabase.com, w SQL Editor uruchom `supabase/setup.sql`, a w Authentication → Providers → Email możesz wyłączyć „Confirm email”, żeby nie trzeba było klikać linku. Z Project Settings → API skopiuj Project URL i klucz `anon` do sekretów `SUPABASE_URL` i `SUPABASE_ANON_KEY`.
- **Google:** dane w ukrytym folderze na Dysku Google tej osoby (konfiguracja poniżej).

## Librus

W Ustawieniach → Librus wpisz login i hasło do Librusa Synergia. Ferrnote pobiera co 3 godziny sprawdziany i kartkówki, zadania domowe oraz plan lekcji na ten i przyszły tydzień. Pokazuje je w widoku **Szkoła**, w kalendarzu i na ekranie Dziś, a dzień wcześniej (domyślnie o 18:00) przypomina o sprawdzianach i zadaniach na jutro. Hasło zostaje na urządzeniu, w folderze konta. Integracja korzysta z nieoficjalnego API, więc gdy Librus coś zmieni, może wymagać poprawki.

## Święta

Kalendarz pokazuje dni wolne od pracy na czerwono (z Wigilią), okazje rodzinne, popularne dni (np. Walentynki, Tłusty czwartek, Andrzejki) oraz kalendarz szkolny: ferie zimowe dla wybranego województwa, przerwy świąteczne, wakacje, początek i koniec roku. Każdą grupę wyłączysz w Ustawieniach → Święta w kalendarzu. Terminy ferii są wpisane na lata 2026 i 2027 (tabela `FERIE` w `app/ui/app.js`), pozostałe daty Ferrnote liczy sam.

## Ekran Dziś

- **Dzień w pigułce:** ciekawostka i cytat dnia (wbudowane, działają bez internetu), imieniny i „ten dzień w historii” (z polskiej Wikipedii, zapamiętywane na urządzeniu),
- **Zapowiedzi:** urodziny, imieniny i rocznice (rozpoznawane po nazwie przypomnienia, np. „Urodziny Ani”) oraz okazje z prezentem (Dzień Matki, Walentynki…). Pokazują się na ekranie Dziś i jako ciche powiadomienie N dni wcześniej (Ustawienia → Zapowiedzi),
- **Profil:** po zalogowaniu możesz ustawić nick i zdjęcie. Synchronizują się między urządzeniami.

Na Androidzie nieodhaczone ważne dni i zapowiedzi pokazują się jako kropka z licznikiem na ikonie Ferrnote.

## Ważne dni

Przypomnienia coroczne (urodziny, rocznice) i każde inne z włączonym przełącznikiem **Ważny dzień** działają w dniu wydarzenia inaczej niż zwykłe:

- **telefon:** po każdym włączeniu ekranu wyskakuje ciche powiadomienie i samo znika. Działa to, dopóki nie klikniesz **Odhacz** na ekranie Dziś. Tego dnia Ferrnote działa w tle (w pasku widać małą ikonę), bo inaczej Android nie powie aplikacji, że ekran się włączył,
- **komputer:** karta na ekranie Dziś oraz powiadomienie przy starcie Ferrnote i po północy.

Za rok przypomnienie włączy się samo.

## Ciche przypomnienia

Każde przypomnienie ma przełącznik **Dzwonek**. Wyłączony oznacza zwykłe powiadomienie bez dźwięku. Nowe przypomnienia są domyślnie ciche.

## Konto Google i synchronizacja

W Ustawieniach kliknij **Zaloguj przez Google**. Dane (notatki dni, zapiski, przypomnienia) trafiają do ukrytego folderu aplikacji na Twoim Google Drive (zakres `drive.appdata`). Ferrnote nie widzi innych plików z Drive'a. Synchronizacja rusza kilka sekund po każdej zmianie, co 5 minut i po otwarciu aplikacji na telefonie. Gdy to samo zmienisz na dwóch urządzeniach, wygrywa nowsza zmiana, a usunięte rzeczy nie wracają. Ustawienia i własne dźwięki zostają osobno na każdym urządzeniu.

Jednorazowa konfiguracja w Google Cloud Console (za darmo):

1. Utwórz projekt i włącz **Google Drive API**.
2. Na ekranie zgody OAuth wybierz **Zewnętrzny**, dodaj zakresy `openid`, `email` i `.../auth/drive.appdata`, a status publikacji ustaw na **W wersji produkcyjnej**. W trybie testowym Google wylogowuje po 7 dniach.
3. W **Dane logowania** wybierz **Utwórz → Identyfikator klienta OAuth → Aplikacja komputerowa**.
4. Client ID i Client secret wpisz jako sekrety repozytorium `GOOGLE_CLIENT_ID` i `GOOGLE_CLIENT_SECRET`.

Wersja zbudowana bez tych sekretów działa normalnie, tylko bez logowania. Klucz można też podać ręcznie w pliku `google_client.json` (`{"client_id": "...", "client_secret": "..."}`) w folderze danych.

## Android

APK powstaje w GitHub Actions razem z wersją na Windowsa. Na telefonie:

- **Dzwonki** ustawia systemowy budzik (AlarmManager), więc dzwonią przy zablokowanym ekranie i przy zamkniętej aplikacji. Powiadomienie gra, dopóki nie klikniesz **Odłóż** albo **Wyłącz**. Aplikacja planuje dzwonki na 45 dni naprzód i odświeża plan przy każdym otwarciu. Po restarcie telefonu przywraca je sama.
- **Dźwięki:** na telefonie dostępnych jest 5 wbudowanych melodii. Głośność to głośność budzika w telefonie.
- **Aktualizacje:** po otwarciu aplikacja sprawdza `latest.json` na GitHubie i pokazuje pasek „Nowa wersja”. Za pierwszym razem Android poprosi o zgodę na instalowanie aplikacji z Ferrnote.
- **Uprawnienia:** przy pierwszym starcie aplikacja prosi o powiadomienia i dokładne budziki. Później można je sprawdzić w Ustawieniach.

Klucz podpisu APK (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`) musi być zawsze ten sam. Z innym kluczem telefon odrzuci aktualizację.

## Launcher i aktualizacje

`FerrnoteLauncher.exe` pokazuje ekran startowy, sprawdza `latest.json` pod adresem z pliku `launcher.json`, pobiera nowy `Ferrnote.exe` z paskiem postępu, sprawdza sumę SHA-256, podmienia plik i uruchamia aplikację. Gdy nie ma internetu albo adresu, od razu uruchamia aplikację.

Jak to włączyć przez GitHuba:

1. Wrzuć ten folder do repozytorium na GitHubie.
2. Wypchnij tag, na przykład `git tag v1.1.1 && git push origin v1.1.1`.
3. Workflow `.github/workflows/release.yml` zbuduje wersję na Windowsa i na Androida, a potem opublikuje wydanie z instalatorem, `Ferrnote.exe`, APK i `latest.json`. Od tej pory każdy nowy tag dociera sam do launchera i do telefonu.

## Budowanie

Na Windowsie (Rust i NSIS):

```powershell
cargo build --release -p ferrnote -p ferrnote-launcher
```

Z Linuksa: `RUSTC_BOOTSTRAP=1 cargo --config tools/cross-windows.toml build --release` (MinGW, std budowane ze źródeł), a instalator przez `makensis installer/ferrnote.nsi`.

Android: `cd app && cargo tauri android build --apk`. Wymaga Android SDK i NDK, a w `app/Cargo.toml` trzeba dopisać `cdylib` do `crate-type`, tak jak robi to workflow.

Struktura:

```
app/                      aplikacja: src/lib.rs (komendy, tray, scheduler), src/model.rs (powtórzenia, scalanie + testy),
                          src/sync.rs (Google OAuth + Drive), ui/ (interfejs), gen/android (projekt Android)
plugins/ferrnote-native/  most do Androida: Kotlin (budziki, powiadomienia, instalacja APK)
launcher/                 launcher z aktualizacjami (Windows)
installer/                skrypt NSIS
tools/                    set-version.ps1, cross-windows.toml
```
