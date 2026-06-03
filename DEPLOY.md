# Déploiement : Supabase + Vercel

---

## PARTIE 1 — Supabase (base de données)

### 1. Créer un compte et un projet

- Va sur https://supabase.com → Sign up avec GitHub
- Clique **New project**
- Remplis : nom du projet, mot de passe DB, région (ex. West EU)
- Attends ~2 minutes que le projet démarre

### 2. Créer la table `songs`

- Menu gauche → **SQL Editor** → **New query**
- Copie-colle tout le contenu du fichier `supabase/schema.sql`
- Clique **Run**
- Vérifie dans **Table Editor** que la table `songs` apparaît

### 3. Récupérer tes clés API

- Menu gauche → **Project Settings** (⚙️) → **Data API**
- Copie :
  - **Project URL** → c'est ta `VITE_SUPABASE_URL`
  - **Project API Keys → anon public** → c'est ta `VITE_SUPABASE_ANON_KEY`

### 4. Tester en local

Copie le fichier d'exemple :

```
cp .env.example .env
```

Ouvre `.env` et remplace les valeurs :

```
VITE_SUPABASE_URL=https://xxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

Lance l'appli :

```
npm run dev
```

Crée un morceau → vérifie dans Supabase Table Editor que la ligne apparaît.

---

## PARTIE 2 — GitHub (requis pour Vercel)

### 5. Créer un dépôt et pousser le code

- Va sur https://github.com → **New repository**
- Nom : `partiture`, visibilité **Private**
- Ne pas cocher "Initialize with README"
- Puis dans le terminal :

```
git remote add origin https://github.com/TON_PSEUDO/partiture.git
git add .
git commit -m "Initial Partiture app"
git push -u origin main
```

Le fichier `.env` est dans `.gitignore` : tes clés ne seront jamais sur GitHub.

---

## PARTIE 3 — Vercel (hébergement)

### 6. Créer un compte Vercel

- Va sur https://vercel.com → **Sign Up** avec GitHub

### 7. Importer le projet

- Tableau de bord → **Add New… → Project**
- Trouve `partiture` dans la liste → **Import**
- Vercel détecte Vite automatiquement, ne change rien

### 8. Ajouter les variables d'environnement

Sur la page d'import, section **Environment Variables**, ajoute :

```
VITE_SUPABASE_URL        = https://xxxxxxxxxx.supabase.co
VITE_SUPABASE_ANON_KEY   = eyJhbGciOi...
```

### 9. Déployer

Clique **Deploy** → attend 1-2 minutes.

Tu obtiens une URL publique :

```
https://partiture-xxxxx.vercel.app
```

---

## Mises à jour automatiques

À chaque `git push`, Vercel redéploie automatiquement. L'URL ne change pas.

```
git add .
git commit -m "ma modification"
git push
```

---

## En cas de problème

| Symptôme                          | Solution                                                    |
| --------------------------------- | ----------------------------------------------------------- |
| Page blanche sur Vercel           | Vercel → Deployments → logs pour voir l'erreur              |
| Bannière "Supabase non configuré" | Vercel → Project Settings → Environment Variables           |
| Erreur 403 / RLS                  | Relancer `supabase/schema.sql` dans le SQL Editor Supabase  |
| Rien ne se sauvegarde             | Vérifier que `VITE_SUPABASE_URL` commence bien par `https://` |
