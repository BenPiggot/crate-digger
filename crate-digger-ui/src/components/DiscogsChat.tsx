import { useState, type ChangeEvent } from 'react';
import { askMcp } from '../../api/releases';


export function DiscogsChat() {
    const [chatQuestion, setChatQuestion] = useState<string>("");
    const [conversation, setConversation] = useState<string[]>([])

    const handleTextInput = (e: ChangeEvent<HTMLTextAreaElement>) => {
        setChatQuestion(e?.target?.value)
    }

    const chatWith = async () => {
        const response = await askMcp(chatQuestion);
        console.log(response)
        setConversation([...conversation, response.answer.answer])
    }

    return (
        <>  
            <h1>Chat</h1>
            <div>

            </div>
            <label 
                htmlFor="message" 
                className="block mb-2.5 text-sm font-medium text-heading">Your message</label>
            <textarea 
                id="message" 
                rows={4} 
                onChange={(e) => handleTextInput(e)}
                className="bg-neutral-secondary-medium border border-default-medium text-heading text-sm rounded-base focus:ring-4 focus:ring-brand-medium block w-full p-3.5 shadow-xs placeholder:text-body" 
                placeholder="Write your thoughts here..."></textarea>
                { conversation.map(section => {
                    return (
                        <p>{section}</p>
                    )
                })
                }
             <button 
                className="text-white bg-gradient-to-br from-purple-600 to-blue-500 hover:bg-gradient-to-bl focus:ring-4 focus:outline-none focus:ring-blue-300 dark:focus:ring-blue-800 font-medium rounded-base text-sm px-4 py-2.5 mt-4 text-center leading-5"
                onClick={() => chatWith()}>
                    Send
            </button>
        </>
    )
}