import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { message } = await req.json();

    const response = await fetch(
      "https://router.huggingface.co/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "meta-llama/Meta-Llama-3-8B-Instruct",
          messages: [
            {
              role: "system",
              content:
                "You are a compassionate AI therapist. Respond calmly and professionally.",
            },
            {
              role: "user",
              content: message,
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("HF ERROR:", errText);
      return NextResponse.json(
        { reply: "AI service temporarily unavailable." },
        { status: 500 }
      );
    }

    const data = await response.json();

    const aiReply =
      data.choices?.[0]?.message?.content || "No response generated.";

    return NextResponse.json({ reply: aiReply });
  } catch (error) {
    console.error("API ERROR:", error);
    return NextResponse.json(
      { reply: "Something went wrong." },
      { status: 500 }
    );
  }
}
