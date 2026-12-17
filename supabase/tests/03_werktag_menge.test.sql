-- Einfache Rechenregeln ohne Testdaten: Produktionstag (Mo–Fr) und Mengenanzeige in der Küche.
begin;
select plan(16);

-- GAMMA produziert Montag bis Freitag. Was am Wochenende fällig wäre, kommt auf den Freitag davor.
-- Feiertage gelten als normale Arbeitstage (Entscheid Dominik 17.12.2026: in der Gastronomie üblich).
select is(werktag_bis('2026-12-14'), date '2026-12-14', 'Montag bleibt Montag');
select is(werktag_bis('2026-12-18'), date '2026-12-18', 'Freitag bleibt Freitag');
select is(werktag_bis('2026-12-19'), date '2026-12-18', 'Samstag → Freitag davor');
select is(werktag_bis('2026-12-20'), date '2026-12-18', 'Sonntag → Freitag davor');
select is(werktag_bis('2026-12-25'), date '2026-12-25', 'Weihnachten (Freitag) ist ein Arbeitstag');
select is(werktag_bis('2027-01-02'), date '2027-01-01', 'Samstag 2.1. → Freitag 1.1. (Neujahr ist Arbeitstag)');

-- Mengenanzeige: kleine Mengen in g bzw. dl, grosse in kg bzw. l, Stück bleiben Stück.
select is(menge_lesbar(0.5, 'kg'), '500 g', '0.5 kg → 500 g');
select is(menge_lesbar(1, 'kg'), '1 kg', '1 kg bleibt 1 kg');
select is(menge_lesbar(1.234, 'kg'), '1.23 kg', 'kg auf zwei Stellen');
select is(menge_lesbar(999, 'g'), '999 g', '999 g bleibt g');
select is(menge_lesbar(1250, 'g'), '1.25 kg', '1250 g → 1.25 kg');
select is(menge_lesbar(0.35, 'l'), '3.5 dl', '0.35 l → 3.5 dl');
select is(menge_lesbar(0.05, 'l'), '0.5 dl', '0.05 l → 0.5 dl');
select is(menge_lesbar(2.5, 'l'), '2.5 l', '2.5 l bleibt l');
select is(menge_lesbar(12, 'Stk'), '12 Stk', 'Stück bleiben Stück');
select is(menge_lesbar(null, 'kg'), null, 'Fehlende Menge bleibt leer');

select * from finish();
rollback;
