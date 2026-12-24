<p align="center">
<a href="https://seaavey.com"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/intro-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/intro-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/intro-dark.svg"><img src="assets/intro-light.svg" width="481" alt="Muhammad Adriansyah, full stack developer and building designer in Bandung, Indonesia. Open seaavey.com"></picture></a><a href="https://github.com/seaavey"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/chart-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/chart-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/chart-dark.svg"><img src="assets/chart-light.svg" width="347" alt="2,017 contributions in 2026, to 24 Dec. May 407, Jun 277, Jul 54, Aug 280, Sep 354, Oct 333, Nov 144, Dec 168"></picture></a><br>
<a href="https://github.com/seaavey/SeavxRouter"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/seavxrouter-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/seavxrouter-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/seavxrouter-dark.svg"><img src="assets/seavxrouter-light.svg" width="828" alt="SeavxRouter: one Go binary that puts nine AI providers behind the OpenAI, Anthropic and Responses APIs"></picture></a><br>
<a href="https://github.com/seaavey/SRouter"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/srouter-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/srouter-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/srouter-dark.svg"><img src="assets/srouter-light.svg" width="414" alt="SRouter, self-hosted LLM gateway in Rust, 28 stars"></picture></a><a href="https://github.com/seaavey/SLive"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/slive-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/slive-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/slive-dark.svg"><img src="assets/slive-light.svg" width="414" alt="SLive repository"></picture></a><br>
<a href="https://github.com/seaavey/ohmyseavx"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/ohmyseavx-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/ohmyseavx-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/ohmyseavx-dark.svg"><img src="assets/ohmyseavx-light.svg" width="414" alt="ohmyseavx repository"></picture></a><a href="https://github.com/seaavey/dotfiles"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/dotfiles-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/dotfiles-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/dotfiles-dark.svg"><img src="assets/dotfiles-light.svg" width="414" alt="dotfiles repository"></picture></a><br>
<a href="https://github.com/seaavey?tab=repositories"><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/tools-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/tools-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/tools-dark.svg"><img src="assets/tools-light.svg" width="828" alt="Tools I work with: Go, Rust, TypeScript, React, Next.js, Vue, Nuxt, Lua, Arch Linux, Hyprland"></picture></a><br>
<a href="https://github.com/seaavey/seaavey/issues/new?title=Hi&amp;body=Write+your+message+here."><picture><source media="(max-width: 600px) and (prefers-color-scheme: dark)" srcset="assets/hello-mobile-dark.svg"><source media="(max-width: 600px)" srcset="assets/hello-mobile-light.svg"><source media="(prefers-color-scheme: dark)" srcset="assets/hello-dark.svg"><img src="assets/hello-light.svg" width="828" alt="Say hi: leave a note as a public GitHub issue"></picture></a>
</p>

### Try my projects

Open one, then copy the commands.

<details name="run">
<summary><b>Run SeavxRouter</b></summary>

```bash
curl -fsSL https://raw.githubusercontent.com/seaavey/SeavxRouter/main/install.sh | sh
seavxrouter
```

Then open `http://127.0.0.1:20128/admin/` and create the admin password.

</details>

<details name="run">
<summary><b>Run SRouter with Docker</b></summary>

```bash
git clone https://github.com/seaavey/SRouter.git
cd SRouter
SROUTER_ADMIN_PASSWORD='pick-something-long' docker compose up -d
```

Then open `http://localhost:3000` and sign in with that password.

</details>

<details name="run">
<summary><b>Build SLive</b></summary>

```bash
git clone https://github.com/seaavey/SLive.git
cd SLive
meson setup _build --buildtype=release
ninja -C _build
./_build/seaavey-live
```

Install the [build dependencies](https://github.com/seaavey/SLive#quick-start) first.

</details>

<details name="run">
<summary><b>Add the ohmyseavx skills</b></summary>

```bash
bunx skills add seaavey/ohmyseavx --list
bunx skills add seaavey/ohmyseavx
```

The first command only lists the skills. The second installs them into the current project.

</details>

<details name="run">
<summary><b>Install my dotfiles</b></summary>

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/seaavey/dotfiles/refs/heads/master/install.sh)"
```

This installs packages, links configs and applies themes. Read [the script](https://github.com/seaavey/dotfiles/blob/master/install.sh) before you run it.

</details>
