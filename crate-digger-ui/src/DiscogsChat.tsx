import { useState, useEffect, type ChangeEvent } from 'react';
import { askMcp } from '../api/releases';


export function DiscogsChat() {
    const [chatQuestion, setChatQuestion] = useState<string>("");
    const [conversation, setConversation] = useState<string[]>([])

    useEffect(() => {


    }, []);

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
            <textarea
                onChange={(e) => handleTextInput(e)}
                placeholder='Ask your question'
             />
                { conversation.map(section => {
                    return (
                        <p>{section}</p>
                    )
                })
                }
             <button onClick={() => chatWith()}>Send</button>
        </>
    )
}