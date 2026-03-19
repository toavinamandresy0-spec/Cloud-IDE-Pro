# ⚡ Cloud IDE Pro v5

IDE web complet · Backend Node.js zéro-dépendance · Docker multi-langage · Nginx · Chat IA · GitHub

---

## 🚀 DÉMARRAGE RAPIDE

### Option A — Sans Docker (juste Node.js)
```bash
node server.js
# → http://localhost:3000
```

### Option B — Stack complète Docker + Nginx (Parrot OS / Debian)
```bash
# 1. Installer Docker
sudo apt update && sudo apt install -y docker.io docker-compose
sudo usermod -aG docker $USER && newgrp docker

# 2. Lancer tout
docker-compose up -d

# 3. Vérifier
curl http://localhost/health
curl http://localhost:3000/api/runners

# 4. Ouvrir
# http://localhost        → via Nginx (port 80)
# http://localhost:3000   → API directe
```

### Commandes Docker utiles
```bash
docker-compose ps                  # statut des services
docker-compose logs -f api         # logs Node.js
docker-compose logs -f runner-python
docker-compose restart api
docker-compose down                # tout arrêter
```

---

## 🗂️ Structure du projet

```
cloud-ide-pro/
│
├── server.js               ← ⭐ Backend Node.js (0 dépendance npm)
├── package.json            ← Métadonnées
├── docker-compose.yml      ← Stack complète
├── runner.py               ← Runner universel Python/PHP/Go/Ruby/Bash
│
├── docker/
│   ├── Dockerfile.api      ← Container Node.js API
│   ├── Dockerfile.python   ← Runner Python 3.12
│   ├── Dockerfile.php      ← Runner PHP 8.2
│   ├── Dockerfile.java     ← Runner Java 21
│   ├── Dockerfile.go       ← Runner Go 1.22
│   ├── Dockerfile.ruby     ← Runner Ruby 3.3
│   ├── Dockerfile.bash     ← Runner Bash (Alpine)
│   └── runner.py           ← Copie du runner (contexte Docker)
│
├── nginx/
│   └── nginx.conf          ← Config Nginx (reverse proxy)
│
├── accueil.html            ← ✅ Landing page animée
├── dashboard.html          ← ✅ Dashboard + statut runners
├── index.html              ← ✅ IDE (Ace Editor + IA + Git) v5
├── chat.html               ← ✅ Assistant IA + GitHub
├── learning.html           ← ✅ Catalogue formations
├── learning-js.html        ← ✅ Leçons JS (8 chapitres)
├── learning-python.html    ← ✅ Leçons Python (8 chapitres)
├── settings.html           ← ✅ Paramètres
├── tools.html              ← ✅ Outils développeur
│
└── advanced-features-2.js  ← Classes avancées (bugs corrigés)
```

---

## 🐛 Correctifs v5 (par rapport à v4)

| Fichier | Bug corrigé |
|---------|-------------|
| `nginx.conf` | `${request_time}` → `$request_time` (syntaxe invalide) |
| `index.html` | Titre et footer affichaient "v4" → corrigé en "v5" |
| `index.html` | `advanced-features-2.js` n'était pas chargé → ajouté |
| `server.js` | Nom de fichier non validé → injection path `../` bloquée |
| `advanced-features-2.js` | `SessionManager.enableAutoSave()` référençait `editor` global → corrigé |
| `advanced-features-2.js` | `evaluateExpression()` utilisait `eval()` → remplacé par `new Function()` strict |
| `advanced-features-2.js` | `getDiff()` retournait `Math.random()` → placeholder honnête |
| `advanced-features-2.js` | `createIDEModules()` ne passait pas l'éditeur à `SessionManager` → corrigé |
| `runner.py` | Fichier temporaire non nettoyé en cas d'exception → `finally: os.unlink()` |
| **Nouveau** | `dashboard.html` manquant → créé avec statut runners en temps réel |
| **Nouveau** | `learning.html` manquant → catalogue des 6 cours avec filtre |
| **Nouveau** | `docker/Dockerfile.*` manquants (7 fichiers) → tous créés |
| **Nouveau** | `package.json` manquant → créé |

---

## 🔌 API REST — 15 endpoints

| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/api/run` | Exécuter JS (local) ou Python/PHP/Go/Java/Ruby/Bash |
| `POST` | `/api/format` | Formater le code |
| `POST` | `/api/analyze` | Analyser qualité + métriques |
| `POST` | `/api/ai` | IA : optimize / fix / document / explain |
| `POST` | `/api/chat` | Assistant IA conversationnel |
| `GET`  | `/api/chat/history` | Historique de la conversation |
| `POST` | `/api/github` | GitHub API : user / repos / commits / contents |
| `GET`  | `/api/runners` | Statut de tous les containers Docker |
| `GET`  | `/api/files` | Lister les fichiers de session |
| `GET`  | `/api/files/:name` | Lire un fichier |
| `POST` | `/api/files` | Créer / sauvegarder (nom validé) |
| `DELETE` | `/api/files/:name` | Supprimer |
| `POST` | `/api/git` | stage / commit / log / branch / checkout |
| `POST` | `/api/compile` | Minifier ou ES6→ES5 |
| `GET`  | `/api/stats` | Statistiques serveur |
| `GET`  | `/health` | Health check |

---

## 🐳 Runners Docker

| Runner | Langage | Port | Image |
|--------|---------|------|-------|
| JS (local) | JavaScript | — | Node.js sandbox |
| runner-python | Python 3.12 | 4001 | python:3.12-alpine |
| runner-php | PHP 8.2 | 4002 | php:8.2-cli-alpine |
| runner-java | Java 21 | 4003 | eclipse-temurin:21 |
| runner-go | Go 1.22 | 4004 | golang:1.22-alpine |
| runner-ruby | Ruby 3.3 | 4005 | ruby:3.3-alpine |
| runner-bash | Bash | 4006 | alpine:3.19 |

**Sécurité par runner** : utilisateur non-root · `no-new-privileges` · `/tmp` tmpfs noexec · limite RAM/CPU · timeout 10s

---

## ⌨️ Raccourcis IDE

| Raccourci | Action |
|-----------|--------|
| `Ctrl+Enter` | Exécuter le code |
| `Ctrl+S` | Sauvegarder |
| `Ctrl+Shift+F` | Formater |
| `Ctrl+Shift+A` | Analyser |
| `Ctrl+P` | Focus terminal |
| `Ctrl+N` | Nouveau fichier |

---

## 🛠️ Technologies

| Composant | Techno |
|-----------|--------|
| Frontend | HTML5, CSS3, JS ES2022, Ace Editor, Font Awesome |
| Backend | Node.js pur (http, crypto, fs, path, url) |
| Runners | Python, PHP, Java, Go, Ruby, Bash dans Docker |
| Proxy | Nginx 1.25 (Alpine) |
| Containerisation | Docker + docker-compose |
| `npm install` | **AUCUN** |

---

## 📝 Licence MIT © 2026 Cloud IDE Pro
