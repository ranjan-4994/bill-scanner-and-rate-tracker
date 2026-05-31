/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { apiFetch } from '../utils/api';
import { Camera, Upload, AlertCircle, RefreshCw, Eye, FileText, Coins } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Bill, UserCredits } from '../types';
import { saveImage } from '../utils/imageDb';

interface ScanUploadProps {
  onScanSuccess: (bill: Bill, isDuplicate: boolean, updatedCredits?: UserCredits) => void;
  userId: string;
  credits: UserCredits | null;
}

export default function ScanUpload({ onScanSuccess, userId, credits }: ScanUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  // Camera States
  const [showCamera, setShowCamera] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please provide a valid image file (PNG, JPG, or WEBP).');
      return;
    }

    setLoading(true);
    setError(null);
    setLoadingMessage('Initializing document extraction...');

    try {
      // Step messages generator to provide high quality responsive feedback
      const msgs = [
        'Uploading scanned copy to secure analyzer...',
        'Booting Gemini 3.5-Flash OCR engine...',
        'Extracting Merchant, Date, and Currency metadata...',
        'Parsing items, unit quantities, and rate fields...',
        'Calculating totals and validating consistency...',
        'Assessing bill duplication fingerprint...'
      ];
      let msgIndex = 0;
      const interval = setInterval(() => {
        if (msgIndex < msgs.length) {
          setLoadingMessage(msgs[msgIndex]);
          msgIndex++;
        }
      }, 2500);

      // Convert to base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const base64Data = reader.result as string;
          const body = {
            image: base64Data,
            mimeType: file.type,
            forceSave: false,
            userId: userId
          };

          const response = await apiFetch('/api/bills/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });

          clearInterval(interval);

          if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || 'The Gemini OCR engine struggled parsing this file. Please ensure text is legible.');
          }

          const resData = await response.json();
          setLoading(false);
          if (resData.success) {
            if (resData.bill && resData.bill.id) {
              await saveImage(resData.bill.id, base64Data);
            }
            onScanSuccess(resData.bill, resData.isDuplicate, resData.credits);
          } else {
            throw new Error('Analysis completed but did not return structured bill details.');
          }
        } catch (err: any) {
          clearInterval(interval);
          setLoading(false);
          setError(err.message || 'Network communication error.');
        }
      };
      
      reader.readAsDataURL(file);

    } catch (err: any) {
      setLoading(false);
      setError(err.message || 'Failed to process file upload.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processImageFile(e.target.files[0]);
    }
  };

  // Turn Camera On / Off
  const startCamera = async () => {
    setError(null);
    setShowCamera(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Your browser or iframe preview environment does not support camera stream access. Try using the “Open” button in the top-right to view the app in its own tab, or upload an image.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err: any) {
      console.error("Camera access failed", err);
      const isPermissionOrIframe = 
        err.name === 'NotAllowedError' || 
        err.name === 'PermissionDeniedError' || 
        String(err).includes('Permission denied') || 
        String(err).includes('permission');
      if (isPermissionOrIframe) {
        setError("Camera permission denied. (iframe-restriction-detected)");
      } else {
        setError(err.message || "Unable to access local camera feed. Please check browser permissions or drag/upload a file.");
      }
      setShowCamera(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        stopCamera();
        
        // Convert to File representation or trigger process directly
        fetch(dataUrl)
          .then(res => res.blob())
          .then(blob => {
            const capturedFile = new File([blob], "captured_receipt.jpg", { type: "image/jpeg" });
            processImageFile(capturedFile);
          })
          .catch(e => {
            console.error("Failed to parse captured preview blob", e);
            setError("Failed to process captured camera image preview.");
          });
      }
    }
  };

  return (
    <div className="w-full bg-stone-50 border border-stone-200 rounded-2xl p-6 shadow-sm">
      <h2 className="text-xl font-medium text-stone-900 tracking-tight flex items-center gap-2 mb-2">
        <FileText className="w-5 h-5 text-stone-500" />
        Analyze Scanned Bill
      </h2>
      <p className="text-sm text-stone-500 mb-4">
        Upload receipt snapshots or snap a picture. Our Gemini AI parses merchant names, calendars, items, rates, and tracks duplicate bills in real-time.
      </p>

      {/* AI Credits Balance Indicator Box */}
      {credits !== null && (
        <div className="mb-4 p-3 bg-stone-900 border border-stone-800 text-stone-100 rounded-xl flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-stone-200">
            <Coins className="w-4.5 h-4.5 text-amber-500 animate-pulse shrink-0" />
            AI Credits Balance:
          </span>
          <span className="font-extrabold text-amber-400 font-mono text-[13px]">{credits.balance.toFixed(3)} Credits</span>
        </div>
      )}

      {/* Error alert */}
      {error && (
        <div className="mb-4 p-4 bg-orange-50 border border-orange-200 text-orange-850 text-sm rounded-xl flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 text-orange-600 mt-0.5" />
          <div className="space-y-1.5 flex-1">
            <span className="font-bold text-orange-950 block">Snapshot Lens Issue</span>
            {error.includes("iframe-restriction-detected") ? (
              <div className="text-xs space-y-1.5 text-orange-800">
                <p className="font-medium">Camera permissions are restricted inside embedded preview containers.</p>
                <div className="bg-white/85 border border-orange-200/60 p-2.5 rounded-lg space-y-1 font-sans text-[11px] leading-relaxed shadow-xs">
                  <div className="flex items-center gap-1.5 font-bold text-orange-900">
                    <span className="w-4 h-4 rounded-full bg-orange-200 text-orange-800 flex items-center justify-center text-[9px] shrink-0">1</span>
                    Click the <b className="text-stone-900">“Open” / “Open in New Tab”</b> action on the top right
                  </div>
                  <div className="flex items-center gap-1.5 font-bold text-orange-900">
                    <span className="w-4 h-4 rounded-full bg-orange-200 text-orange-800 flex items-center justify-center text-[9px] shrink-0">2</span>
                    Allow system camera permissions when prompted by your browser
                  </div>
                  <div className="flex items-center gap-1.5 font-bold text-orange-900">
                    <span className="w-4 h-4 rounded-full bg-orange-200 text-orange-800 flex items-center justify-center text-[9px] shrink-0">3</span>
                    Then, run the Live Camera Scanner flawlessly!
                  </div>
                </div>
                <p className="text-[11.5px] font-medium text-orange-750">
                  💡 You can also immediately drag &amp; drop or select a snapshot of any receipt below instead.
                </p>
              </div>
            ) : (
              <p className="text-xs leading-relaxed font-semibold">{error}</p>
            )}
          </div>
        </div>
      )}

      {/* Scanning loading screen */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 px-4 bg-white border border-stone-200 rounded-xl">
          <RefreshCw className="w-10 h-10 text-stone-400 animate-spin mb-4" />
          <p className="text-stone-800 font-medium text-center">{loadingMessage}</p>
          <p className="text-stone-400 text-xs text-center mt-2 max-w-md">
            Gemini parses detailed table layouts, extracting individual item, unit pricing, rate indices, and cataloging properties cleanly.
          </p>
        </div>
      ) : showCamera ? (
        /* Camera UI Panel */
        <div className="relative bg-black rounded-xl overflow-hidden shadow-inner flex flex-col items-center border border-stone-800">
          <video 
            ref={videoRef} 
            className="w-full max-h-[420px] object-cover bg-black" 
            playsInline 
            muted 
          />
          <canvas ref={canvasRef} className="hidden" />
          
          <div className="absolute top-4 left-4 right-4 flex justify-between">
            <span className="px-3 py-1 bg-stone-900/80 backdrop-blur text-white text-xs font-mono rounded-full border border-stone-800 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              Live Lens Frame
            </span>
          </div>

          <div className="w-full p-4 bg-stone-900 flex justify-center gap-3">
            <button
              onClick={capturePhoto}
              className="px-6 py-2.5 bg-white text-stone-900 text-sm font-medium hover:bg-stone-100 active:scale-95 rounded-lg flex items-center gap-2 transition"
            >
              <Camera className="w-4 h-4" />
              Capture Bill
            </button>
            <button
              onClick={stopCamera}
              className="px-4 py-2.5 bg-stone-800 text-stone-200 text-sm font-medium hover:bg-stone-700 rounded-lg transition"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        /* Drag n Drop Upload Core Card */
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition ${
            dragActive 
              ? 'border-stone-800 bg-stone-100/60' 
              : 'border-stone-200 bg-white hover:border-stone-400'
          }`}
        >
          <div className="p-4 bg-stone-50 rounded-full mb-4 border border-stone-100 shadow-sm">
            <Upload className="w-8 h-8 text-stone-400" />
          </div>
          
          <p className="text-stone-700 font-medium mb-1">
            Drag & drop receipt image or <span className="text-stone-900 underline cursor-pointer hover:text-stone-900 font-semibold relative">
              browse files
              <input
                type="file"
                className="absolute inset-0 opacity-0 cursor-pointer"
                accept="image/*"
                onChange={handleFileChange}
              />
            </span>
          </p>
          <p className="text-xs text-stone-400 mb-6">Supports JPEG, PNG, WEBP files up to 10MB</p>

          <div className="w-full max-w-xs h-[1px] bg-stone-100 mb-6" />

          {/* Camera Scan alternative */}
          <button
            onClick={startCamera}
            className="px-5 py-2 bg-stone-900 text-white text-sm font-medium hover:bg-stone-800 active:scale-95 rounded-lg flex items-center gap-2 transition shadow-sm"
          >
            <Camera className="w-4 h-4" />
            Scanner Camera Capture
          </button>
        </div>
      )}
    </div>
  );
}
