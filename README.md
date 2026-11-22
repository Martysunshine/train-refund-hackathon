<p align="center">
  <img src="docs/readme/banner.png" alt="BahnRefund. Train delayed? Money back. A white high-speed train." width="100%">
</p>

<p align="center">
  <b>Your Deutsche Bahn refund claim in one minute.</b><br>
  Snap your ticket, tap how late you were, and see what Deutsche Bahn owes you.
</p>

<p align="center">
  <a href="https://bahnrefund.com"><b>Try it live at bahnrefund.com →</b></a>
</p>

<br>

## 📊 Jury: see our live numbers

BahnRefund is live and real people are using it. **We'd love for you to see it for yourself:** open our private stats page and watch users, visits and sent claims come in, hour by hour.

> **[bahnrefund.com/stats](https://bahnrefund.com/stats)**<br>
> Username: `jury`<br>
> Password: `ice-late-money-back`

The page updates every minute and shows totals only, never anyone's personal data.

## The problem

In 2025, only **60 %** of Deutsche Bahn's long-distance trains arrived on time. Four in ten were late, and in October almost every second one was ([DB](https://ibir.deutschebahn.com/2025/de/zusammengefasster-lagebericht/entwicklung-der-geschaeftsfelder/geschaeftsfeld-db-fernverkehr/entwicklung-im-berichtsjahr/), [Statista](https://de.statista.com/statistik/daten/studie/1404488/umfrage/puenktlichkeit-der-fernzuege-der-deutschen-bahn)).

So picture it: your ICE rolls in 70 minutes late, you grab your bag and head home. That's usually where it ends. Many people don't even know they're entitled to money back, and those who do rarely bother to claim it.

The rule itself is simple. Arrive **60 minutes** late and you get **25 %** of your fare back. Arrive **120 minutes** late and it's **50 %**. It's EU law, and Deutsche Bahn has to pay. Getting there is the hard part: a long form full of legal terms, train numbers and times to dig up, and you still don't know whether it's worth the effort. So most people just leave the money on the table.

## Our solution

BahnRefund turns that form into one minute on your phone. Take a photo of your ticket and our AI reads the route, date, train and price. Tap how late you arrived and you see the amount right away. Don't remember how late you were? Enter the train number and we look up the recorded arrival in a delay archive for you. If you want, we email you a ready-to-send claim and the official EU form, already filled in. Add your name and IBAN, send it off, done.

<p align="center">
  <img src="docs/readme/flow.png" alt="The flow in four steps: snap the ticket, check the details, pick the delay, get the claim." width="100%">
</p>

## Why it's different

**📸 A photo instead of a form.** Nobody likes typing in train numbers. A photo of a paper or phone ticket is enough. No photo? Answer a few short questions instead.

**⚡ Know right away if it's worth it.** You see the amount before you fill in or send anything. No account, no waiting.

**📄 A finished claim, not a how-to guide.** You don't get instructions, you get the claim itself: written in your name, ready to send, with the official EU form already filled in.

**🔒 We don't want your data.** We never see your name, address or bank details, you write those into the form yourself. The ticket photo is read and thrown away. The only thing we store is your email address, and only if you ask for the claim by email.

**💸 The money is yours.** No subscription, no commission, no middleman. Deutsche Bahn pays straight into your account.

**🧮 Calculated by rules, not guessed.** The AI only reads the ticket. Every euro amount comes from our own rules engine based on the EU regulation, including the edge cases: return tickets, DB's €4 minimum, the Deutschlandticket and season tickets.

## An example

Lena takes the ICE from Cologne to Berlin on a **€89.90** ticket. She arrives **2 hours and 10 minutes** late.

She snaps her ticket, confirms the details and taps "120 minutes or more". BahnRefund shows her: **you're owed €44.95.** Confetti. A minute later the finished claim is in her inbox.

## Under the hood

| Part | How it works |
| --- | --- |
| **Reading the ticket** | Claude by Anthropic reads the photo and returns structured journey data. The image is never stored. |
| **Finding the delay** | An optional lookup in the bahnhoftafel.de delay archive: train number and date in, recorded arrival at your station out. |
| **Calculating the amount** | Our own rules engine for Art. 19 of Regulation (EU) 2021/782, exact to the cent with integer maths. The server recalculates every amount itself and never trusts the browser. |
| **Writing the claim** | A claim letter in German plus the official EU form as a PDF, filled in automatically and sent by email via Resend. |
| **Stack** | Next.js and React on Cloudflare Workers with a D1 database. Fast, cheap and served close to every user. |
| **Quality** | Around 280 automated tests (rules engine, flows, real browsers on desktop and mobile) plus automated accessibility checks. |
| **Privacy** | No cookies, no tracking. Our stats only count visits per day and hour, without knowing who visited. |

## What's next

**More trains, more countries.** The EU regulation covers every rail operator in the EU, from FlixTrain to ÖBB, SNCF and Trenitalia, so the same flow works for all of them. Countries with their own passenger rights, like Switzerland or the UK, can follow.

**A smoother flow.** Look up the delay on its own as soon as the ticket is read, so you don't even have to tap. Remind you when one of your trips was late.

**Room to make money.** BahnRefund is free today, and there are several clear ways to earn from it later:

- **A full-service option.** We send the claim in our name, handle all the back and forth with Deutsche Bahn, and keep a small share of the money we get back. The do-it-yourself path stays free for anyone who wants it.
- **A growing user list.** Every claim request comes with an email address, and the list grows with every delay. With the users' consent, it becomes a direct channel for new features, the full-service option and partner offers.
- **Partners.** Travel insurers, booking platforms and employers who reimburse business trips all care about delays, and the same engine can run inside their products.

## For developers

Code, architecture, commands and configuration are in [docs/TECHNICAL.md](docs/TECHNICAL.md), deployment is in [DEPLOY.md](DEPLOY.md).

```sh
npm install
cp .env.example .env.local
npm run dev    # http://localhost:3000
```

<br>

<p align="center">
  <sub>BahnRefund is an independent project and not affiliated with Deutsche Bahn. Not legal advice: Deutsche Bahn reviews and decides every claim.</sub>
</p>
