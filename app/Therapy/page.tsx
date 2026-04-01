"use client"

import { useState, useEffect, useRef } from "react"
import styles from "@/styles/therapy.module.css"
import Image from "next/image"
import Link from "next/link"
import Markdown from "react-markdown";
import toast, { Toaster } from "react-hot-toast";
import { BeatLoader } from "react-spinners"
import { jsPDF } from "jspdf";

export default function Home() {

  const [prompt, setPrompt] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [generatingReport, setGeneratingReport] = useState<boolean>(false);
  const [assessmentData, setAssessmentData] = useState<any>(null);

  const chatContainerRef = useRef(null);

  const getDate = () => {
    const date = new Date()
    return `${date.getHours()}:${date.getMinutes()}:${date.getSeconds()}`
  }

  const [chatHistory, setChatHistory] = useState([
    { id: 1, message: 'Hello', sender: 'model', time: getDate() },
  ])

  // Generate assessment summary message
  const generateAssessmentSummary = (assessment: any) => {
    const { problem, score, maxScore, level, timestamp } = assessment;
    const percentage = Math.round((score / maxScore) * 100);
    
    // Handle both old format (object) and new format (string)
    const levelStr = typeof level === 'object' ? level.level : level;
    
    let summary = `# Mental Health Assessment Summary\n\n`;
    summary += `**Issue Evaluated:** ${problem}\n`;
    summary += `**Assessment Level:** ${levelStr}\n`;
    summary += `**Score:** ${score}/${maxScore} (${percentage}%)\n\n`;
    
    if (levelStr === 'Good') {
      summary += `Your mental health appears to be in a good state. I'm here to help you maintain your well-being and continue practicing healthy habits. Feel free to talk about anything on your mind!`;
    } else if (levelStr === 'Moderate') {
      summary += `You may be experiencing some challenges. I'll provide supportive conversation and coping strategies. Let's work through this together.`;
    } else {
      summary += `Your responses suggest you may benefit from professional support. I'm here to listen and provide guidance, but please consider consulting with a real doctor or mental health professional for comprehensive care.`;
    }
    
    return summary;
  }

  // Helper function to get level string
  const getLevelString = (level: any) => {
    return typeof level === 'object' ? level.level : level;
  }

  // Helper function to get color classes based on level
  const getLevelColorClasses = (level: any) => {
    const levelStr = typeof level === 'object' ? level.level : level;
    if (levelStr === 'Good') {
      return { bg: 'bg-green-100', border: 'border-green-300', text: 'text-green-700', buttonBg: 'bg-green-500' };
    } else if (levelStr === 'Moderate') {
      return { bg: 'bg-yellow-100', border: 'border-yellow-300', text: 'text-yellow-700', buttonBg: 'bg-yellow-500' };
    } else {
      return { bg: 'bg-red-100', border: 'border-red-300', text: 'text-red-700', buttonBg: 'bg-red-500' };
    }
  }

  // Load assessment data from localStorage on mount
  useEffect(() => {
    const savedAssessment = localStorage.getItem('mentalHealthAssessment');
    if (savedAssessment) {
      const assessment = JSON.parse(savedAssessment);
      setAssessmentData(assessment);
      
      // Add assessment summary to chat
      const assessmentMessage = generateAssessmentSummary(assessment);
      setChatHistory([
        {
          id: 0,
          message: assessmentMessage,
          sender: 'model',
          time: getDate()
        },
        ...chatHistory
      ]);
    }
  }, []);

  const onPromptChange = (e: any) => {
    localStorage.setItem('prompt', e.target.value)
    setPrompt(e.target.value)
  }

  const RequestGemini = async (prompt: any, contextualPrompt?: string) => {
    // Generate context-aware system prompt based on assessment
    let systemContext = "";
    if (assessmentData) {
      const levelStr = getLevelString(assessmentData.level);
      systemContext = `\n\nContext: The user has been assessed for ${assessmentData.problem}. `;
      systemContext += `Their assessment level is "${levelStr}" with a score of ${assessmentData.score}/${assessmentData.maxScore}. `;
      
      if (levelStr === 'Good') {
        systemContext += `The user is in a good mental state. Provide supportive, positive conversational therapy.`;
      } else if (levelStr === 'Moderate') {
        systemContext += `The user may be experiencing challenges. Provide supportive therapy with coping strategies.`;
      } else {
        systemContext += `The user needs professional support. Provide empathetic listening while encouraging professional consultation. Do not replace professional medical advice.`;
      }
    }

    const response = await fetch('/api/therapy', {
      method: 'POST',
      body: JSON.stringify({ message: contextualPrompt || prompt + systemContext }),
      headers: {
        'Content-Type': 'application/json'
      }
    })

    const data = await response.json()

    setChatHistory((prevChatHistory) => [
      ...prevChatHistory,
      { id: prevChatHistory.length + 1, message: data.reply, sender: 'model', time: getDate() }
    ]);

    setLoading(false)

    setChatHistory((prevChatHistory) => {
      const updatedChatHistory = [...prevChatHistory];
      localStorage.setItem('chatHistory', JSON.stringify(updatedChatHistory));
      return updatedChatHistory;
    });

  }

  const deleteChatHistory = () => {
    localStorage.removeItem('chatHistory')
    setChatHistory([])
  }

  const generateReport = async () => {
    if (chatHistory.length <= 1) {
      toast.error("Start a conversation first to generate a report")
      return
    }

    setGeneratingReport(true)
    toast.success("Generating your mental health report...")

    const conversation = chatHistory.map(chat => 
      `${chat.sender === 'user' ? 'Patient' : 'Therapist'}: ${chat.message}`
    ).join('\n\n')

    try {
      const response = await fetch('/api/therapy', {
        method: 'POST',
        body: JSON.stringify({ 
          message: `Generate a professional mental health assessment report based on this conversation. Include sections for: 1. Patient Concerns 2. Assessment Summary 3. Recommendations 4. Follow-up Suggestions. Make it suitable for sharing with a real doctor.\n\n${conversation}`
        }),
        headers: {
          'Content-Type': 'application/json'
        }
      })

      const data = await response.json()
      
      if (data.reply) {
        downloadReport(data.reply)
        toast.success("Report downloaded successfully!")
      } else {
        toast.error("Failed to generate report")
      }
    } catch (error) {
      toast.error("Error generating report")
    }

    setGeneratingReport(false)
  }

  const downloadReport = (reportContent: string) => {
    const doc = new jsPDF()
    const date = new Date().toLocaleDateString()
    
    doc.setFontSize(20)
    doc.text("Mental Health Assessment Report", 20, 20)
    
    doc.setFontSize(12)
    doc.text(`Generated on: ${date}`, 20, 30)
    doc.text("-".repeat(80), 20, 35)
    
    const lines = doc.splitTextToSize(reportContent, 170)
    doc.text(lines, 20, 45)
    
    doc.save(`Mental_Health_Report_${Date.now()}.pdf`)
  }

  // Scroll to the bottom whenever chatHistory changes
  useEffect(() => {
    // @ts-ignore
    chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
  }, [chatHistory]);


  // handle click
  const onHandleClick = async () => {
    setLoading(true)
    if (prompt == "") {
      toast.error("Please enter the prompt")
      return
    }

    setChatHistory((prevChatHistory) => [
      ...prevChatHistory,
      { id: prevChatHistory.length + 1, message: prompt, sender: 'user', time: getDate() }
    ]);

    await RequestGemini(prompt)
    setPrompt("")

  }

  const handleSubmit = (e: any) => {
    if (e.key === "Enter") {
      onHandleClick()
    }
  }

  // show welcome message
  useEffect(() => {
    const visited = localStorage.getItem('visited')
    if (!visited) {
      toast.success("Welcome to Gemini")
      setTimeout(() => {
        toast.success("Get started by entering the prompt")
      }, 2500)
      localStorage.setItem('visited', "true")
    }
  })

  useEffect(() => {
    const chatHistory = localStorage.getItem('chatHistory')
    if (chatHistory) {
      setChatHistory(() => JSON.parse(chatHistory))
    }
  }, [])

  return (
    <main className={styles.container}>
      <Toaster />
      <div className="flex flex-col gap-4">
        <div className="flex justify-between items-center">
          <Link href="/" className="flex gap-2 items-center font-bold">
            <Image src="/consultation.png" alt="logo" width={30} height={30} />
            <h1 className="text-2xl">Mentify</h1>
          </Link>
          <div className="flex gap-3">
            <button 
              onClick={generateReport}
              disabled={generatingReport || chatHistory.length <= 1}
              className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {generatingReport ? (
                <BeatLoader color="#fff" size={10} />
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                  <line x1="12" y1="18" x2="12" y2="12"/>
                  <line x1="9" y1="15" x2="15" y2="15"/>
                </svg>
              )}
              <span>{generatingReport ? "Generating..." : "Generate Report"}</span>
            </button>
            <Link 
              href="/" 
              className="flex items-center gap-2 px-4 py-2 bg-gray-200 dark:bg-gray-700 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m12 19-7-7 7-7"/>
                <path d="M19 12H5"/>
              </svg>
              <span>Back to Home</span>
            </Link>
          </div>
        </div>
        
        {/* Assessment Status Banner */}
        {assessmentData && (() => {
          const levelStr = getLevelString(assessmentData.level);
          const colors = getLevelColorClasses(assessmentData.level);
          return (
            <div className={`p-4 rounded-lg ${colors.bg} ${colors.border}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-lg">Assessment: {assessmentData.problem}</h3>
                  <p className="text-sm">
                    Level: <span className={`font-bold ${colors.text}`}>{levelStr}</span>
                    {' | '}Score: {assessmentData.score}/{assessmentData.maxScore}
                  </p>
                </div>
                {levelStr === 'Needs Attention' && (
                  <a 
                    href="tel:1800111153" 
                    className={`flex items-center gap-2 px-4 py-2 ${colors.buttonBg} text-white rounded-lg hover:opacity-90 transition-colors text-sm`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    <span>Call Helpline</span>
                  </a>
                )}
              </div>
            </div>
          );
        })()}
      </div>
      <div className={`flex flex-col mt-2 ${styles.chatHistory}`} ref={chatContainerRef}>
        {chatHistory.length > 0 && chatHistory.map((chat) => (
          <div key={chat.id} className="mb-5 relative">
            <div className={`p-5 rounded-md ${chat.sender == "user" ? styles.user : styles.model}`}>
              <div className={styles.icons}>
                <Image src={chat.sender == "user" ? "/patient.png" : "/doctor.png"} alt="logo" width={30} height={30} />
              </div>
              <Markdown className="mt-2">
                {chat.message}
              </Markdown>
            </div>
          </div>
        ))}
      </div>
      <div className={`flex justify-center items-center gap-5 ${styles.inputContainer}`}>
        <div className="relative">
          <input type="text" placeholder="Enter the prompt" value={prompt} className={`${styles.input}`} onChange={onPromptChange} onKeyDown={handleSubmit}/>
          <Image src="/clean.png" alt="logo" width={20} height={20} className="absolute top-3 right-3 cursor-pointer hover:scale-105 transition-all duration-300 ease-in-out" onClick={deleteChatHistory}/>
        </div>
        {loading ? (
          <button className={styles.button} disabled>
            <BeatLoader color="#fff" size={10} />
          </button>
        ) : (
          <button className={styles.button} onClick={onHandleClick}>send</button>
        )}
      </div>
    </main>
  )
}
