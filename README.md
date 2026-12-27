# Pet Cursor

Thirty-one animated pets that replace your mouse arrow. They walk behind your hand, click with a paw and react to what happens on your computer: they type along with you, throw away what you delete and catch what you download. They fetch the ball, too. They arrive as babies and grow a little every day, learn tricks, dress for the season and can bring a friend.

![The pets on a dune landscape](site/share.png)

**[Try it in your browser](https://seanluis.github.io/pets/)** · also in [Português](https://seanluis.github.io/pets/pt/) and [Español](https://seanluis.github.io/pets/es/)

## Download

| System | File | Requirements |
|---|---|---|
| Mac | [pet-cursor-mac.zip](../../releases/latest/download/pet-cursor-mac.zip) | macOS 11 or newer, Apple Silicon and Intel |
| Windows | [pet-cursor-windows.zip](../../releases/latest/download/pet-cursor-windows.zip) | Windows 10 and 11, 64-bit or ARM |
| Linux | [pet-cursor-linux.zip](../../releases/latest/download/pet-cursor-linux.zip) | GNOME 45 to 50, or any desktop on X11 |

The apps are free and **not signed or notarized** with a paid Apple or Microsoft certificate, so your system will warn you the first time. That is expected. The steps below get you past it, and every build is made in public by [GitHub Actions](../../actions) from the code in this repo.

### Mac

1. Unzip and drag **Pet Cursor** to **Applications**.
2. Double-click it. macOS says it can't verify the app: click **Done** (not *Move to Trash*).
3. Open **System Settings → Privacy & Security**, scroll down to **Security** and click **Open Anyway**. Confirm with your password. You only do this once.
4. Pick your pet. It lives in the paw icon in the menu bar.

### Windows

1. Right-click the .zip, choose **Extract All** and keep the folder wherever you like.
2. Double-click **Pet Cursor** (or **Pet Cursor ARM** on an ARM computer). There is nothing to install.
3. If the blue *Windows protected your PC* window shows up, click **More info** and then **Run anyway**.
4. Pick your pet. It lives next to the clock.

### Linux

```bash
unzip pet-cursor-linux.zip
cd "Pet Cursor for Linux"
bash install.sh
```

No password needed: it installs only for your user. On GNOME it adds an extension, so log out and back in to see the paw at the top right. On other X11 desktops, look for **Pet Cursor** in your app menu. To uninstall: `bash install.sh --remove`.

**Ctrl+Alt+M** (**Control+Option+Command+M** on Mac) hides the pet and gives you the arrow back. The same shortcut brings it back.

## Updating

From version 8.3, your pet tells you when there is a new version, in the paw menu and in the settings window. It never installs anything by itself. To update:

1. Quit Pet Cursor from its menu or its settings.
2. [Download](#download) the new version and put it in place of the old one. On Linux, run `bash install.sh` again.
3. Open it. As the apps aren't signed, your system may ask you to allow it again.

Your pet, its age and your settings are kept. To hear about new versions by email, click **Watch → Custom → Releases** at the top of this page.

## Staying out of your way

- **Game mode** (on by default): when something fills the screen, your pet steps aside, stops reading the mouse and the keyboard, and gives you the arrow back. It returns by itself when you leave. On Windows and Linux this works with any full-screen window. On a Mac, where many people work in full screen, it also has to be a game or something that keeps the display awake, like a movie or some slides. The shortcut brings your pet back if you want it there anyway.
- **Quiet mode**: your pet just follows you, without playing, making sounds or reacting. Turn it on in the settings, or from the paw menu on Mac and Windows.
- **Meeting mode** (on by default): while an app is using the microphone, your pet goes quiet by itself. It only checks whether the microphone is on and never listens, so it doesn't need permission.
- **See-through while you type** (on by default): when the pointer is over text, your pet fades while you type and comes back when you stop or move the mouse. On GNOME it fades when the text you're typing is under it.
- **Nap for 1 hour**: it goes away and comes back by itself. You'll find it in the paw menu and in the settings window. The shortcut wakes it early.

## Troubleshooting

<details>
<summary><b>Mac: "Pet Cursor is damaged and can't be opened", or there is no Open Anyway button</b></summary>

macOS marks everything downloaded from a browser as quarantined. With the app already in Applications, open **Terminal** and run:

```bash
xattr -dr com.apple.quarantine "/Applications/Pet Cursor.app"
```

Then open it normally. The *Open Anyway* button only stays there for about an hour after you try to open the app: double-click it again and go back to Privacy & Security.
</details>

<details>
<summary><b>Mac: it doesn't react to my files, or I clicked "Don't Allow"</b></summary>

The pet works without any permission; access to Desktop, Documents and Downloads only lets it react when a file appears or goes away. Turn it on in **System Settings → Privacy & Security → Files and Folders → Pet Cursor**. To be asked again from scratch, quit the app and run:

```bash
tccutil reset All app.petcursor.mac
```

After updating, macOS may treat the app as a new one and ask again. That also happens because it isn't signed.
</details>

<details>
<summary><b>Windows: there is no "Run anyway" button, or the file disappears</b></summary>

- Before extracting, right-click the .zip → **Properties** → tick **Unblock** → **OK**, and extract it again.
- If *Smart App Control* is on (Windows 11), it blocks every unsigned app with no way to make an exception. You can check it in **Windows Security → App & browser control**. Turning it off lowers your protection and may not be easy to undo, so only do it if you understand that; you can still use the pets in the browser.
- If your antivirus quarantines it, compare the file with `SHA256SUMS.txt` from the release before restoring it: `Get-FileHash .\pet-cursor-windows.zip` in PowerShell.
- On a work or school computer, your administrator may block unsigned apps.
</details>

<details>
<summary><b>Linux: "Permission denied"</b></summary>

Run it with `bash install.sh` instead of `./install.sh`. If the installed program lost its permission: `chmod +x ~/.local/bin/pet-cursor`. Don't use `sudo`: it would install the pet for the root user, not for you.
</details>

<details>
<summary><b>Linux: the paw or the pet doesn't show up</b></summary>

- **GNOME:** log out and back in, then turn on *Pet Cursor* in the **Extensions** app, or run `gnome-extensions enable pet-cursor@pet.cursor`.
- **KDE and other Wayland desktops:** apps can't follow the mouse everywhere. Choose an X11 session on the login screen.
- **X11 with a black box around the pet:** turn on your desktop's compositor (window effects).
- **Missing libraries on a minimal system:** `sudo apt install libx11-6 libxext6 libxfixes3 libxi6 libxrandr2`.
- Run `~/.local/bin/pet-cursor` in a terminal to read the error.
</details>

## Use it on a web page

Free for personal and noncommercial sites ([license](#license)). Copy [`pet-cursor.js`](pet-cursor.js) next to your page and add this before closing the `body`:

```html
<script src="pet-cursor.js" data-pet="cat" data-clothes="seasonal" data-grow="yes" data-friend="dog"></script>
```

`data-clothes="seasonal"` dresses it for the time of year, `data-grow="yes"` makes it arrive as a baby and grow with each day of visits, and `data-friend` brings it company. All three are optional.

To make it react to your buttons:

```html
<button data-pet-event="delete">Delete</button>
```

Or from your code:

```js
const m = PetCursor({ pet: 'fox' });
m.event('download');    // create, folder, delete, emptyTrash, copy, cut, paste, undo, save, screenshot, search, done, error…
m.event('keypress');    // one per key; 'erases' when deleting
m.play('inLove');       // happy, surprised, angry, sad, proud, cheeky, scared, thoughtful…
m.play('eat');          // sniff, housefly, lick, scratch, wallow, sneeze, coffee, quirk…
m.ball();               // throws it from the pointer; the pet fetches it
m.play('trick');        // paw, spin, kiss, balance or backflip
m.growUp(1);            // growth spurt: 0 is a baby and 1 is a grown-up
m.update({ clothes: 'scarf sunglasses', head: 'wool', friend: 'duck' });

const v = await PetCursor.video({ pet: 'fox', name: 'Luna' }); // an 8 second video (mp4 or webm)
```

Every option is listed at the bottom of the [play page](https://seanluis.github.io/pets/play.html).

## Privacy

It knows that you are typing, not what you type. It looks at the names of your files, never at what's inside, and only in Desktop, Documents, Downloads and the trash. It knows whether the microphone is in use, and never listens. The apps go online only once a week, to read a [one-line file](https://seanluis.github.io/pets/version.txt) with the number of the latest version. They send nothing about you; GitHub, which hosts that file, sees your IP address, as with any website. Turn it off with **Tell me about new versions** in the settings. You can turn the reactions off in the settings.

The chameleon needs to know the color of what's underneath. On a web page it reads that page's own styles. On Windows and Linux it looks at three dots of the screen around it, only while it is the chosen pet, and doesn't store them. On Mac it doesn't look at the screen: it uses the color of the open app's icon.

## Building from source

On Ubuntu or Debian:

```bash
sudo apt install git curl zip libglib2.0-bin libx11-dev libxext-dev libxfixes-dev libxi-dev libxrandr-dev python3-pip
bash build.sh
```

This builds all three apps and leaves the .zip files in `downloads/`. With Docker, from any system:

```bash
docker run --rm -v "$PWD":/src -w /src ubuntu:24.04 bash -c "apt-get update && apt-get install -y git curl ca-certificates zip libglib2.0-bin libx11-dev libxext-dev libxfixes-dev libxi-dev libxrandr-dev python3-pip && bash build.sh"
```

To see the website: `python3 build-site.py` and open `_site/index.html`.

### Releasing a new version

1. Make your changes, bump the number in `VERSION` (and in `mac/Info.plist` and `desktop/windows/resources.rc`) and describe them in `CHANGELOG.md`.
2. Push to `main`. [GitHub Actions](.github/workflows/publish.yml) builds the apps, creates the release if the version is new, and publishes the site.

### Translating the site

The pages in `site/` are written in English and the translations live in `site/i18n/`. To add a language, copy the three `.es.json` files, translate the values, add the language to `LANGS` in `build-site.py` and to the switcher of both pages.

## What's in each folder

| Path | What it is |
|---|---|
| `pet-cursor.js` | The engine: pets, animations, reactions and expressions. A single file, no dependencies |
| `site/` | The home page, `play.html` and their translations |
| `mac/` | The Mac app. `sign.sh` signs it if you have an Apple Developer account |
| `desktop/` | The Windows and Linux apps and the GNOME extension |

## Support

Pet Cursor is free. If your pet makes you smile, you can [buy me a coffee](https://buymeacoffee.com/seanluis).

## License

Pet Cursor is free for **noncommercial use** under the [PolyForm Noncommercial License 1.0.0](LICENSE). In short (the license text is what counts):

- **You can** use it, clone it, change it and share it for personal projects, study, hobbies, schools, charities and other noncommercial purposes. When you share it, include the license and its `Required Notice` line.
- **You can't** sell it or use it for commercial purposes, for example in a paid product or on a company's website.

The source is public, but because of that limit this isn't an open source license. For commercial use, [open an issue](../../issues) to ask for permission.

The third-party pieces keep their own licenses, listed in `desktop/LICENSES.txt` and `site/fonts/LICENSE.txt`. It is built with [QuickJS-ng](https://github.com/quickjs-ng/quickjs), [PlutoVG](https://github.com/sammycage/plutovg), Baloo 2 and Figtree.
