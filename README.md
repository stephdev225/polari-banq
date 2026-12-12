# Polari Banq

Application bancaire en français (Next.js 15 + Supabase) : inscription, connexion par mot de passe ou Face ID (passkeys), comptes chèques / épargne / CELI / Visa, virements entre comptes, virements Interac entre clients, paiement de factures (immédiat, programmé, mensuel), gestion des cartes, relevés mensuels, notifications, profil et sécurité.

> Projet de portfolio : les fonds sont fictifs.

## Démarrer
```bash
npm install
cp .env.example .env.local   # puis remplir les deux variables
npm run dev
```

## Base de données
Les migrations SQL sont dans `supabase/migrations/` (tables, RLS, fonctions bancaires sécurisées, tâches pg_cron).
