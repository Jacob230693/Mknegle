# M K Negle · bookingside

Bookingside til Mette på mknegle.dk. Kunder vælger behandling, skriver deres oplysninger, vælger tid i en kalender og betaler 50 kr. i depositum. Mette ser og styrer sine bookinger på **mknegle.dk/kalender**.

## Sådan hænger det sammen

| Del | Tjeneste | Pris |
|---|---|---|
| Hjemmeside og server | Netlify (Free) | Gratis, også til en forretning |
| Database med bookinger | Supabase (Free) | Gratis |
| Depositum: MobilePay, kort, Apple Pay, Google Pay | Stripe | Gebyr pr. betaling |
| Bekræftelser på mail | Resend | Gratis op til 3.000 mails/md. |
| Domæne | mknegle.dk | Det I har købt |

Siden virker også uden Stripe og Resend. Så bliver bookinger bekræftet med det samme uden depositum, og der sendes ingen mails.

## Ret priser og åbningstider

Alt står i `public/catalog.js`: behandlinger, priser, varighed, tilvalg, depositum og åbningstider. Ret filen på GitHub, så opdaterer siden sig selv efter et minut.

## Opsætning, trin for trin

### 1. Supabase (database)
1. Opret en konto på supabase.com og lav et nyt projekt (region: Frankfurt eller Stockholm).
2. Gå til **SQL Editor**, indsæt hele `supabase/schema.sql` og tryk **Run**.
3. Gå til **Project Settings → API** og find *Project URL* og den hemmelige nøgle (*service_role* eller *secret key*). Den hemmelige nøgle må aldrig deles eller lægges i koden.

### 2. Netlify (hjemmesiden)
1. Opret en konto på netlify.com med "Sign up with GitHub".
2. **Add new project → Import an existing project → GitHub**, vælg repoet `mknegle` og tryk **Deploy** (indstillingerne læses fra `netlify.toml`).
3. Under **Project configuration → Environment variables** tilføjes:

| Navn | Værdi |
|---|---|
| `SUPABASE_URL` | Project URL fra Supabase |
| `SUPABASE_SERVICE_KEY` | Den hemmelige nøgle fra Supabase |
| `ADMIN_PASSWORD` | Mettes kode til kalenderen (fx 4 tilfældige ord) |
| `SESSION_SECRET` | En lang tilfældig tekst (mindst 32 tegn) |
| `ICS_KEY` | En anden lang tilfældig tekst (bruges til kalender-abonnement) |
| `SITE_URL` | `https://mknegle.dk` |

4. **Deploys → Trigger deploy**, så variablerne bliver brugt.

### 3. Domænet mknegle.dk
1. I Netlify: **Domain management → Add a domain** `mknegle.dk`.
2. Netlify viser de DNS-records, der skal oprettes. Log ind hos jeres domæneudbyder og opret præcis dem. Det kan tage op til et par timer, før det virker.

### 4. Stripe (depositum)
Stripe-kontoen skal oprettes af Mette selv, med hendes oplysninger og bankkonto.
1. Opret konto på stripe.com og udfyld virksomhedsoplysningerne.
2. **Settings → Payment methods**: slå MobilePay, Apple Pay og Google Pay til (kort er slået til fra start).
3. **Developers → Webhooks → Add endpoint**: URL `https://mknegle.dk/api/stripe-webhook`, events `checkout.session.completed` og `checkout.session.expired`.
4. Tilføj i Netlify: `STRIPE_SECRET_KEY` (sk_live_...) og `STRIPE_WEBHOOK_SECRET` (whsec_... fra webhooken). Deploy igen.
5. Test først med testnøgler (sk_test_...) og Stripes testkort 4242 4242 4242 4242.

### 5. Mails (Resend)
1. Opret konto på resend.com, tilføj domænet `mknegle.dk` og opret de DNS-records, Resend viser, hos domæneudbyderen.
2. Tilføj i Netlify: `RESEND_API_KEY`, `MAIL_FROM` = `M K Negle <booking@mknegle.dk>` og `ADMIN_EMAIL` = Mettes mail (hun får besked om hver ny booking). Deploy igen.

## Mettes kalender
- Åbn **mknegle.dk/kalender** og log ind med `ADMIN_PASSWORD`.
- På iPhone: tryk Del → **Føj til hjemmeskærm**, så ligger den som en app.
- Hun kan se ugen, trykke på en booking for detaljer, aflyse, og tilføje aftaler "efter aftale" eller blokere tid.
- Bookingerne kan også vises i iPhone-kalenderen: Indstillinger → Kalender → Konti → Tilføj konto → Andet → Tilføj abonnement, og brug `https://mknegle.dk/api/calendar?key=` + værdien af `ICS_KEY`.

## Sikkerhed
- Bookinger kan aldrig overlappe; databasen afviser det (også hvis to kunder trykker samtidig).
- Kunder kan kun se, *hvornår* der er optaget, aldrig hvem.
- En ubetalt booking holdes i 30 minutter og frigives derefter.
