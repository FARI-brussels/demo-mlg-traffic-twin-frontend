# Traffic Scenario Generator - MLG Traffic Twin Demo

A traffic simulation and visualization tool using SUMO (Simulation of Urban MObility) for backend simulations and Vue 3 + Deck.gl for interactive 3D/2D visualization.

## Overview

This application allows you to:
- Generate traffic simulations with and without roadworks/closures
- Visualize traffic scenarios in 2D and 3D with animated vehicles
- Compare traffic metrics between scenarios
- Upload and manage multiple network configurations
- Analyze congestion patterns and traffic flow

## Prerequisites

- **Node.js** (latest LTS recommended) and **pnpm** (this project uses pnpm as the package manager)


### Node.js Installation

Install the latest Node.js LTS on Linux using one of the following methods:

#### Option 1: Using Node Version Manager (nvm) - Recommended

```bash
# Install nvm (latest version)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash

# Restart your terminal or run:
source ~/.bashrc  # or ~/.zshrc

# Install latest Node.js LTS
nvm install --lts
nvm use --lts

# Verify installation
node --version
npm --version
```

#### Option 2: Direct Installation (Ubuntu/Debian)

```bash
# Using NodeSource repository (latest LTS)
curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

### pnpm Installation

This project uses **pnpm** as the package manager. Install it after Node.js:

```bash
# Option 1: Install pnpm globally using npm (comes with Node.js)
npm install -g pnpm

# Option 2: Using the standalone installer
curl -fsSL https://get.pnpm.io/install.sh | sh -

# Option 3: Using Corepack (bundled with Node.js)
corepack enable
corepack prepare pnpm@latest --activate

# Verify installation
pnpm --version
```


```

## Frontend Setup

The frontend is built with Vue 3, Vite, and Deck.gl for high-performance 3D/2D visualization.

### 1. Install dependencies

```bash
cd frontend
pnpm install
```

**Note:** This project uses `pnpm` as the package manager. If you haven't installed pnpm yet, see the [pnpm Installation](#pnpm-installation) section above.

### 2. Configure Mapbox Token

Create a `.env` file and set the required frontend environment variables.

- If you're working in a monorepo layout, place it in `frontend/.env`
- If you're using this repository directly, place it at the repository root as `.env`

```bash
# .env (or frontend/.env in a monorepo)
VITE_MAPBOX_TOKEN=your_mapbox_token_here

# Place the backend url here : ulb.ac .....
VITE_BACKEND_URL="ulb blabla"
```

You can get a free Mapbox token by signing up at [mapbox.com](https://www.mapbox.com/).

**Note:** The `.env` file is gitignored and will not be committed to the repository.
Also note the variable name is **`VITE_BACKEND_URL`** (not `VUTE_BACKEND_URL`).

You can start from the template file `env.example` (copy it to `.env`).

### 3. Start development server

```bash
pnpm dev
```

The application will be available at `http://localhost:5173`

### 4. Build for production

```bash
pnpm build
```

Built files will be in `frontend/dist/`
