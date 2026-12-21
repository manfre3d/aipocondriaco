const express = require("express");
const cors = require('cors');
const path = require('path');
require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");
const app = express();

app.use(logger);
app.use(express.json());
app.use(cors());

// Null without an API key: the prompts route then runs the scripted demo
const genAI = process.env.GEMINI_API_KEY ? new GoogleGenerativeAI(process.env.GEMINI_API_KEY) : null;
//-------------------------------------------------------
//server port 
//todo add .env Port variable
const port = process.env.PORT || 3000;

//routes sectiong to differentiate api calls
const createPromptsRouter = require("./routes/prompts.js");

const utentiRouter =require("./routes/utenti.js");

const patologieRouter =require("./routes/patologie.js");

const attivitaFisiche =require("./routes/attivitaFisiche.js");

//-------------------------------------------------------
/*  route use
    necessary to use the operations in the specific routes
*/
app.use("/prompts", createPromptsRouter(genAI))

app.use("/utenti", utentiRouter)

app.use("/patologie", patologieRouter)

app.use("/attivitaFisiche", attivitaFisiche)

// Serve Angular build and fall back to index.html for client-side routing
const angularDist = path.join(__dirname, '../frontend/dist/frontend/browser');
app.use(express.static(angularDist));
app.get('*', (req, res) => {
    res.sendFile(path.join(angularDist, 'index.html'));
});

//-------------------------------------------------------
/*basic logger that shows the url being called on the server*/
function logger(req, res, next) {
    console.log(req.originalUrl);
    next();
}

//-------------------------------------------------------
// server listening start
app.listen(port, () => {
    const mode = process.env.GEMINI_API_KEY ? "live" : "demo";
    console.log(`Server listening on port ${port} [${mode} mode]`);
});
