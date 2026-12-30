<div align="center">

<img src="assets/apple-touch-icon.png" width="88" alt="Pourline logo">

# Pourline

**A coffee brewing guide for Android that reads the Timemore Dot scale over Bluetooth.**

[![CI](https://github.com/JMP-X/pourline/actions/workflows/ci.yml/badge.svg)](https://github.com/JMP-X/pourline/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/JMP-X/pourline)](https://github.com/JMP-X/pourline/releases/latest)
[![License: MIT](https://img.shields.io/github/license/JMP-X/pourline)](LICENSE)
![Android 8.0+](https://img.shields.io/badge/Android-8.0%2B-3ddc84?logo=android&logoColor=white)

[Download](https://github.com/JMP-X/pourline/releases/latest) · [Report a bug](https://github.com/JMP-X/pourline/issues/new/choose) · [Changelog](CHANGELOG.md)

<img src="docs/screenshots/brew.png" width="820" alt="A guided brew: the scale reads 120.7 g, 14 g to go in the third pour">

</div>

Pourline shows the live weight in large type and walks you through a recipe pour by pour. It keeps your beans, grind settings and brews on the phone. There is no account, no tracking and no cloud.

No scale at hand? **Try without a scale** runs the whole app on a simulated one.

## Features

- **Live scale:** weight, flow, timer, ratio, tare and the brew curve
- **Guided brews:** weigh, grind, rinse, add ice, then timed pours with a target on the scale and a vibration at each step
- **Recipes for five kinds of brewing:** V60, AeroPress, espresso, matcha and anything else, with added steps such as a syrup or a spice
- **Shelf:** beans, grams left in the bag, grinders, and a grind setting for each recipe
- **Journal:** curves, ratings, notes, comparison, "Brew again" and CSV export
- **Edit from an iPhone or computer:** an optional page on your own Wi-Fi, protected by a code
- **Backup:** one JSON file, to merge or to restore
- **Look:** five color schemes, light and dark, portrait and landscape
- **Screen saver:** the time, while the scale is away

| | |
|---|---|
| ![Recipes sorted by brewer](docs/screenshots/recipes.png) | ![One recipe with its pours](docs/screenshots/recipe.png) |
| ![Choosing the beans before a brew](docs/screenshots/beans.png) | ![A saved brew with its curve](docs/screenshots/journal-brew.png) |
| ![Five color schemes](docs/screenshots/colors.png) | ![The screen saver shows the time](docs/screenshots/screen-saver.png) |

## Install

1. Download `Pourline.apk` from the [latest release](https://github.com/JMP-X/pourline/releases/latest) on your phone.
2. Open it, and allow your browser or file app to install apps if Android asks.
3. Open Pourline, tap **Connect scale**, and hold the button on the Dot until it enters pairing mode.

You need Android 8.0 or later with Bluetooth LE. The only supported scale is the **Timemore Dot (TES017)**.

## Status

The Bluetooth connection and live weight have been used with a real Dot. The espresso, AeroPress and matcha guides have so far been tested only with a simulated scale. If something reads wrong on yours, please [open an issue](https://github.com/JMP-X/pourline/issues/new/choose).

## Privacy

Everything is stored on the phone. Pourline contacts no server. The internet permission is there for the optional editing page, which is off until you turn it on. That page is not encrypted, so use it only on a network you trust.

## Build

There is no Gradle project. On Ubuntu 24.04:

```sh
sudo apt install openjdk-21-jdk-headless nodejs aapt apksigner zipalign dalvik-exchange libandroid-23-java
./build.sh
```

The result is `build/Pourline.apk`, signed with a debug key made on the first run. [CONTRIBUTING.md](CONTRIBUTING.md) covers the tests and releases, and [docs/architecture.md](docs/architecture.md) explains how the parts fit together.

## Contributing

Bug reports, recipes and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems as described in [SECURITY.md](SECURITY.md).

## Credits

- [Open scale protocol](https://github.com/TIMEMORE-COFFEE/open-scale-protocol) by Timemore
- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type, [SIL Open Font License](assets/FONT-LICENSE.txt)
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) by Kazuhiko Arase, MIT

Pourline is an independent project. It is not made or endorsed by Timemore, and product names belong to their owners.

## License

[MIT](LICENSE). The bundled font and QR code library keep their own licenses, listed above.
