PET CURSOR FOR LINUX

Install
1. Extract the folder.
2. Open a terminal there and type:   bash install.sh
   It detects your desktop and installs the right version. No password needed.

What it installs
- On GNOME 45 to 50 (Ubuntu, Fedora and others): an extension. Log out and back in,
  and a little paw shows up at the top right.
- On Cinnamon, Xfce, MATE and other X11 desktops: a program in your menu
  called "Pet Cursor".
- On KDE with Wayland it can't work across the whole desktop yet. On KDE with X11, it does.

If something goes wrong
- "Permission denied": use   bash install.sh   instead of   ./install.sh
  Don't use sudo: it would install it for another user.
- The paw doesn't show up in GNOME: log out and back in, then
     gnome-extensions enable pet-cursor@pet.cursor
- The program doesn't start: run   ~/.local/bin/pet-cursor   to read the error. If it
  says permission denied:   chmod +x ~/.local/bin/pet-cursor
- More help: https://github.com/SeanLuis/pets#troubleshooting

Use it
- Ctrl+Alt+M hides it and gives you the arrow back. The same shortcut brings it back.
- With the program: open it again from the menu to change pets or quit.

It grows with you
It arrives as a baby and grows a little every day you use it. Along the way it learns
tricks and earns clothes. The days don't have to be in a row: if you skip some, it waits.
The paw menu (on GNOME) or the settings window shows how long is left. If you'd rather have a grown-up from the start,
turn off "Grow up with me".
In "Clothes" you choose whether it dresses for the season on its own or wears whatever you
like, and you can bring it company: another pet that follows it and plays with it.

Play with it
From the paw at the top, on GNOME, or the settings window you can throw it a ball, give it a treat
or cuddle it. You can also kick the ball by moving the mouse over it.
With "Remind me to take breaks" on, it has a coffee every 50 minutes so that you
stop for a while too.

It reacts to what you do
It types and erases along with you, and has a gesture for everything: copy, cut, paste,
save, undo, search, creating a file or a folder, finishing a download, throwing something
in the trash, emptying it, opening and closing programs, taking a screenshot,
connecting a USB drive, plugging in the charger, running low on battery and playing music.
Turn it off in the settings: "React to what I do" and "Type with me".

On GNOME it doesn't recognize the paste, cut, save, search and undo shortcuts,
because GNOME doesn't let an extension see the keyboard.

Privacy
It knows that you are typing, not what you type. It looks at the names of your files,
never at what's inside, and only in Desktop, Documents, Downloads and the trash.
It knows that you copied something, not what, and that the microphone is in use, but it
never listens. It stores none of that and sends nothing about you.
It goes online only once a week, to read the number of the latest version from the
project's website. Turn it off in the settings: "Tell me about new versions".

Update
When there is a new version, you get a notice, and the paw menu (on GNOME) or the settings
window says so. Download it and run   bash install.sh   again.
Your pet and your settings are kept.

Uninstall
bash install.sh --remove
