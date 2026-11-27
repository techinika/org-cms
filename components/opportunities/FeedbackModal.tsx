"use client";

import { useState, useEffect } from "react";
import { X, Send, Mail, Loader2 } from "lucide-react";
import { getProgressLabel, getDefaultEmailMessage } from "./shared";

interface FeedbackModalProps {
  app: {
    id: string;
    name: string | null;
    company_name: string | null;
    email: string | null;
    tender_email: string | null;
  };
  initialStatus: string;
  initialMessage: string;
  onSend: (status: string, message: string) => void;
  onClose: () => void;
  isSending: boolean;
}

export default function FeedbackModal({
  app,
  initialStatus,
  initialMessage,
  onSend,
  onClose,
  isSending,
}: FeedbackModalProps) {
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState(initialMessage);
  const recipientEmail = app.email || app.tender_email;

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSending) onClose();
    };
    document.addEventListener("keydown", handleEsc);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleEsc);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose, isSending]);

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    setMessage(getDefaultEmailMessage(newStatus, app.name || app.company_name || "Applicant"));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={() => {
        if (!isSending) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-gray-900">Update Progress</h3>
            <p className="text-sm text-gray-500 truncate">
              {app.name || app.company_name || "Applicant"} • {getProgressLabel(status)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">New Status</label>
            <select
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="input-base bg-white"
            >
              <option value="in_review">In Review</option>
              <option value="interview_pending">Interview Pending</option>
              <option value="technical_exam_pending">Technical Exam</option>
              <option value="contract_signing_pending">Contract Signing</option>
              <option value="hired">Hired</option>
              <option value="started_job">Started Job</option>
              <option value="started_internship">Started Internship</option>
              <option value="rejected">Rejected</option>
              <option value="not_proceeding">Not Proceeding</option>
              <option value="quit">Quit</option>
            </select>
          </div>

          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Email Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={7}
              className="input-base resize-none"
              placeholder="Enter personalized message..."
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Mail className="w-4 h-4 flex-shrink-0" />
            <span className="truncate">
              {recipientEmail
                ? `Email will be sent to: ${recipientEmail}`
                : "No applicant email on file — status will update without sending an email"}
            </span>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSend(status, message)}
            disabled={isSending}
            className="px-4 py-2 text-sm font-medium text-white bg-[#3182ce] hover:bg-[#2c5cb8] rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
          >
            {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {recipientEmail ? "Update & Send Email" : "Update Status"}
          </button>
        </div>
      </div>
    </div>
  );
}