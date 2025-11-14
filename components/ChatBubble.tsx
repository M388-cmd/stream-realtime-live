
import React from 'react';
import { TranscriptionMessage } from '../types';

interface ChatBubbleProps {
  message: TranscriptionMessage;
}

const ChatBubble: React.FC<ChatBubbleProps> = ({ message }) => {
  const isUser = message.speaker === 'user';
  
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-xs md:max-w-md lg:max-w-2xl px-4 py-2 rounded-xl ${
          isUser
            ? 'bg-blue-600 rounded-br-none'
            : 'bg-gray-700 rounded-bl-none'
        } ${message.isFinal ? 'opacity-100' : 'opacity-60'}`}
      >
        <p className="text-white">{message.text}</p>
      </div>
    </div>
  );
};

export default ChatBubble;
