const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion
} = require("@whiskeysockets/baileys")

const pino = require("pino")
const fs = require("fs")
const path = require("path")
const readline = require("readline")
const { Boom } = require("@hapi/boom")

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
})

const question = (text) => new Promise((resolve) => rl.question(text, resolve))

async function startALMEER() {

  const { state, saveCreds } = await useMultiFileAuthState("./session")

  const { version } = await fetchLatestBaileysVersion()

  const sock = makeWASocket({
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    browser: ["ALMEER XMD", "Chrome", "1.0.0"],
    auth: state,
    version
  })

  // Pairing Code Login
  if (!sock.authState.creds.registered) {

    const phoneNumber = await question("Enter your WhatsApp number with country code: ")

    const code = await sock.requestPairingCode(phoneNumber.trim())

    console.log(`
=============================
     ALMEER XMD PAIRING
=============================

Your Pairing Code:

${code}

Open WhatsApp → Linked Devices → Enter Code
`)
  }

  // Connection Update
  sock.ev.on("connection.update", (update) => {

    const { connection, lastDisconnect } = update

    if (connection === "close") {

      const shouldReconnect =
        (lastDisconnect?.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut

      console.log("Connection closed")

      if (shouldReconnect) {
        console.log("Reconnecting ALMEER XMD...")
        startALMEER()
      }

    } else if (connection === "open") {

      console.log("✅ ALMEER XMD BOT CONNECTED SUCCESSFULLY")
    }
  })

  // Save Session
  sock.ev.on("creds.update", saveCreds)

}

startALMEER()
