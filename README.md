Wtyczka której zadaniem jest blokowanie potencjalnie niebezpiecznych i nielegalnych stron. Ma to na celu zapobieganiu zagrożeniom w sieci. Listę domen pobieramy z ogólno dostepnego źródła:

- https://github.com/StevenBlack/hosts
- https://hole.cert.pl/domains/v2/domains.txt

Nie jest to perfekcyjny system, więc może zawodzić - tak jak każdy inny

Blokowanie odbywa się przez mechanizm declarativeNetRequest (żądanie jest blokowane zanim strona się załaduje), a localhost (127.0.0.1, ::1) oraz adresy IP są celowo pomijane, więc nie powinny być blokowane.

Jak wgrać wtyczkę:

1. Kliknij 3 kropki / paski w prawym górnym rogu przeglądarki
2. Kliknij w "Rozszerzenia"
3. Włącz "Tryb Dewelopera"
4. Kliknij "Załaduj rozpakowane"
5. Wybierz folder w którym znajduje się wtyczka
6. Włącz wtyczkę
7. Gotowe!

