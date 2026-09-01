const Groq = require("groq-sdk");

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

async function analyzeRepo(data) {
  const prompt = `
You are a senior software engineer.

Analyze this GitHub repository and return STRICT JSON ONLY.

Repository Data:
Name: ${data.name}
Description: ${data.description}
Stars: ${data.stars}
Language: ${data.language}

README:
${data.readme}

Return ONLY:
{
  "summary": "short summary at least 2 lines",
  "tech_stack": ["tech1", "tech2"],
  "improvements": ["suggestion1", "suggestion2"],
  "complexity": "Beginner | Intermediate | Advanced",
  "readme": "Good | Average | Poor"

}
`;

  const response = await groq.chat.completions.create({
    model: "openai/gpt-oss-20b",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
  });

  return response.choices[0].message.content;
}

module.exports = { analyzeRepo };

async function connectDB(){

  try{
    await mongoose.connect(process.env.MONGODB_URI)
.then(()=> console.log("MongoDB connected"))
  }
  catch(err){
    console.error("MongoDB connection error:", err);
  }
}

function p(){ // it is basically return the result of the asynchronous function 
  return new Promise((resolve,reject) => {
      let s=true;
      if(s) resolve("Success");
      else reject("Error");
  })
}

async function test(){
try{
  const d=await p();
  console.log(d);
}
  catch(err){
    console.error("Error:", err);
  }
  

}

async function answerRepoQuestion(question, context) {
  const prompt = `
You are an AI assistant that answers questions about a GitHub repository.

Answer the user's question using ONLY the repository context provided below.

If the context does not contain enough information to answer the question, say:
"I couldn't find enough information in the repository."

Be accurate, concise, and explain the relevant code when appropriate.

Repository Context:
${context}

User Question:
${question}
`;

  const response = await groq.chat.completions.create({
    model: "openai/gpt-oss-20b",
    messages: [
      {
        role: "user",
        content: prompt
      }
    ],
    temperature: 0.2
  });

  return response.choices[0].message.content;
}

module.exports = {
  analyzeRepo,
  answerRepoQuestion
};