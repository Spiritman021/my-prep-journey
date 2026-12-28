# My Prep Journey

A simple daily dashboard for students preparing for IBPS, SBI and RBI exams: exam countdown,
mini goals, a timetable with a timer for each task, a day streak, mock test scores, a weekly report,
a mistake notebook, a syllabus checklist and timed maths practice. Built with React, Vite, TypeScript, Tailwind CSS and Firebase. It runs on Firebase's free Spark plan.

## What you need

- [Node.js](https://nodejs.org) 22.12 or newer. Check with `node -v`.
- A Google account.
- Java 21 or newer, only for the security rules tests. Check with `java -version`.

Install the project and the Firebase command-line tool:

```bash
npm install
```

```bash
npm install -g firebase-tools
```

## Set up Firebase

### 1. Create the project

1. Open the [Firebase console](https://console.firebase.google.com) and create a project.
2. Google Analytics is not needed, so you can turn it off.
3. Stay on the **Spark** (free) plan.

### 2. Turn on Google sign-in

1. Open **Authentication** and choose **Get started**.
2. Under **Sign-in method**, choose **Google** and turn on **Enable**.
3. Set the public name to "My Prep Journey", choose a support email, and save.

### 3. Create the Firestore database

1. Open **Firestore Database** and choose **Create database**.
2. If asked for an edition, choose **Standard**. Keep the database ID as `(default)`.
3. Choose the location `asia-south1 (Mumbai)`. This cannot be changed later.
4. Choose **Production mode**. It blocks all access until you deploy the rules in step 7.

### 4. Get your web app settings

1. Open **Project settings** (the gear icon) and stay on the **General** tab.
2. Under **Your apps**, choose the web icon `</>`, enter a name and register the app.
3. Copy the example file:

   ```bash
   cp .env.example .env
   ```

4. Open `.env` and paste each value from the `firebaseConfig` shown in the console:

   | In `.env`                           | In `firebaseConfig` |
   | ----------------------------------- | ------------------- |
   | `VITE_FIREBASE_API_KEY`             | `apiKey`            |
   | `VITE_FIREBASE_AUTH_DOMAIN`         | `authDomain`        |
   | `VITE_FIREBASE_PROJECT_ID`          | `projectId`         |
   | `VITE_FIREBASE_STORAGE_BUCKET`      | `storageBucket`     |
   | `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `VITE_FIREBASE_APP_ID`              | `appId`             |

These values are visible to anyone who opens the site, which is normal for Firebase web apps.
`firestore.rules` is what protects the data. Never put a service account key in this project.

### 5. Add authorized domains

Google sign-in works only on addresses you allow.

1. Open **Authentication > Settings > Authorized domains**.
2. Make sure `localhost` is listed. If it is not, add it so you can sign in while developing.
3. `your-project-id.web.app` and `your-project-id.firebaseapp.com` are normally there already.
4. If you later connect your own domain, add it here too.

### 6. Connect this folder to your project

```bash
firebase login
```

```bash
firebase use --add
```

Choose your project and enter `default` as the alias. This creates a `.firebaserc` file.

### 7. Deploy the security rules

```bash
npm run deploy:rules
```

Do this before you use the app. Until then every read and write is refused.

### 8. Run it locally

```bash
npm run dev
```

Open `http://localhost:5180`. Use `localhost`, not `127.0.0.1`, because only `localhost` is authorized.

### 9. Put it online

```bash
npm run deploy:site
```

This builds the site and prints its address. Run it again whenever you change the code. Run
`npm run deploy:rules` again whenever you change `firestore.rules`.

## Tests

The logic behind each feature, such as dates, streaks, the timer and mock scores:

```bash
npm test
```

Security rules, including that user A cannot read or write user B's data. This
runs on your own computer and never touches your real data:

```bash
npm run test:rules
```

If it says it needs a newer Java and you use Homebrew on a Mac, install one:

```bash
brew install openjdk@21
```

Then run the tests with it:

```bash
JAVA_HOME="$(brew --prefix openjdk@21)" PATH="$(brew --prefix openjdk@21)/bin:$PATH" npm run test:rules
```

## Class lists

The **Classes** card lists the classes of a batch, for every signed-in user. With more than one
list, buttons choose which one shows. Drag a class onto a day to plan it.
Once its task is done on any day, the class is crossed out. They are matched by name and subject,
so a task whose name was changed does not count. The tick next to a class marks it done without
planning it, which adds no study time. The arrow undoes a class: a task done today goes back to not
done, but earlier days keep their timetable and streak. This is saved in `users/{uid}/classes`. Each list is a file in `data/`, with the first class at the top, saved in Firestore under
`courses`. Nobody can change it from the app. To add classes or a new batch, edit or add a file,
then save it with its name:

```bash
npm run save:classes -- saarthi-alpha-2026
```

This uses the account signed in to the Firebase command-line tool.

### Class notes

A class with notes has a **Notes** button, which opens them on the whole screen. They are pages in
`src/notes/<list>/`, named after the class number, such as `class-5.html` or `class-14-17.html`.
They are part of the site, not saved in Firestore, so they go online with the next website update.
The button needs an account, but like every file of a website the pages themselves are not secret.
To add notes, import a folder of pages named like `Class 5 Notes - Topic.html`:

```bash
npm run import:notes -- saarthi-alpha-2026 "/path/to/the/folder"
```

Only the text is imported. The look of the notes is in `src/notes.css`.

## Maths practice

The **Practice** tab has a daily workout of 12 questions, timed rounds for 10 skills at 7 levels,
and multiplication tables from 1 to 50. An answer is checked once it has as many characters as the
right one. Only the first try counts as right.

Finished rounds are saved to `users/{uid}/rounds` and daily workouts to `users/{uid}/workouts`.
Both are kept on the device first, so they work offline and sync later. A round that is left
before the end is not saved. Questions and levels are set in `src/lib/practice.ts`.

## Android app

`android/` is an Android app that shows the live website and adds two home screen widgets: day
streak and today's tasks. Tap a circle in the tasks widget to mark that task done, or tap it again
to undo; without a connection it is saved later. Because the app shows the website, a website update reaches the app without
installing it again. Only changes inside `android/` need a new build.

1. In **Project settings > General**, add an Android app with the package name
   `com.vanand.myprepjourney` and the SHA-1 fingerprint of the key that signs it. For the key
   on your computer:

   ```bash
   keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android
   ```

2. Download `google-services.json` into `android/app/`. It is not saved in Git.
3. Open `android/` in Android Studio, or build it with Java 17:

   ```bash
   cd android && ./gradlew assembleRelease
   ```

The app is then in `android/app/build/outputs/apk/release/`. An update installs over the old app
only when the same computer's key signed both, so keep a copy of `~/.android/debug.keystore`.

### Automatic builds

`.github/workflows/android.yml` builds the app on GitHub whenever something in `android/` changes
on `main`. It saves the result as `public/my-prep-journey.apk`, which the **Download App** button
on the website opens. Run `git pull` afterwards, because that adds a commit.

It needs two repository secrets, under **Settings > Secrets and variables > Actions**. Each command
copies one value, ready to paste:

- `ANDROID_KEYSTORE_BASE64`

  ```bash
  base64 -i ~/.android/debug.keystore | pbcopy
  ```

- `GOOGLE_SERVICES_JSON_BASE64`

  ```bash
  base64 -i android/app/google-services.json | pbcopy
  ```

If the website moves to another address, change `SITE` in `android/app/build.gradle.kts`. The
widgets have their own copy of the 60% and streak rules in `Plan.kt`. They refresh when you leave
the app, about every 30 minutes, at midnight in India, and when you press refresh.

## Common problems

| What you see                              | What to do                                                        |
| ----------------------------------------- | ----------------------------------------------------------------- |
| "Firebase is not set up yet"              | Fill in `.env`, then stop and restart `npm run dev`.              |
| "This web address is not allowed..."      | Add the address under Authorized domains (step 5).                |
| "Google sign-in is not turned on..."      | Enable Google (step 2).                                           |
| "You do not have access to this data"     | Deploy the rules (step 7).                                        |
| The Google window does not open           | Allow pop-ups for the site.                                       |

## How it works

- **Dates** always use India time (Asia/Kolkata), whatever the device is set to.
- **Mini goals** are smaller targets with their own date, up to 20 at a time. They do not affect the streak. Tasks planned for a goal fill its progress bar as they are done; ticking the goal itself is up to you.
- **Timetable**: plan today and the next 27 days, up to 12 tasks a day. Each task has its own timer length. Drag tasks to reorder them or onto another day to move them, and drag a mini goal onto a day to plan a task for it.
- **A task is done** when its timer runs to the end, or when you mark it done. If its timer was running or paused, the whole minutes studied so far are saved. Without a timer, no study time is added. It counts for the day it was planned on, and only today's tasks can be started. Undo puts a task back but keeps any study time.
- **Earlier days** open from the day streak card or with "Earlier days" in the timetable, back to the day the account was made. Their tasks can be marked done or not done, which updates the streak, but not added, changed or deleted.
- **Repeating tasks** are copied to every day that can be planned, and to new days as they come. Changing or deleting one day's copy leaves the others alone. Full days are skipped.
- **Revisions**: a finished task can be added again 1, 7 and 21 days later, for up to 15 minutes. They count as normal tasks on those days.
- **Mock tests**: scores are compared as a percentage of the total marks. Accuracy is correct answers out of those attempted, over your last 5 mocks. Marks left empty use 1 per correct answer and minus ¼ per wrong one.
- **Weekly report** covers the last 7 days, including today, and counts every finished timer, and the time studied on tasks marked done early.
- **Syllabus**: the common topics are in `src/lib/syllabus.ts`. Each user can add their own.
- **Day streak**: a day counts when at least 60% of its tasks are done. A day with no timetable breaks the streak. Today never breaks it before midnight.
- **Focus sessions** count on the day they finish. Pausing keeps the remaining time; Reset discards the session. Free sessions add study time but do not complete a task.
- **The timer** is stored in the browser as timestamps, so it stays right after a refresh. It is not shared between devices.
- **Installing**: on Android, press the install button at the top or choose Install app in Chrome's menu. On an iPhone, open the site in Safari and choose Share > Add to Home Screen.
- **Offline**, the app opens and works after your first visit, and syncs later. Signing in needs a connection. `public/sw.js` does this only in the built site, not with `npm run dev`.
- **Firestore indexes**: every query uses Firestore's automatic indexes, so `firestore.indexes.json` is empty.
