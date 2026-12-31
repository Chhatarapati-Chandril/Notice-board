import asyncHandler from "../utils/asyncHandler.js";
import ApiError from "../utils/ApiError.js";
import ApiResponse from "../utils/ApiResponse.js";
import { cookieOptions } from "../constants.js";
import normalizeEmail from "../validators/email.rule.js";
import isValidPassword from "../validators/password.rule.js";
import { beginAdminLogin, verifyAdminLogin, startAdminEnrollment, confirmAdminEnrollment,
  startReplacement, confirmReplacement, adminMfaStatus, changeAdminPasswordWithPolicy, regenerateAdminRecoveryCodes } from "../services/adminMfa.service.js";

const sendSession = (res,result,message="Login successful") => {
  const {accessToken,refreshToken,userId,role}=result;
  res.cookie("accessToken",accessToken,cookieOptions);
  res.cookie("refreshToken",refreshToken,cookieOptions);
  return res.status(200).json(new ApiResponse({accessToken,userId,role},message));
};
const sendSetupDone=(res,result)=>{
  res.clearCookie("accessToken",cookieOptions);
  res.clearCookie("refreshToken",cookieOptions);
  return res.status(200).json(new ApiResponse(result,"Authenticator configured. Sign in again."));
};

export const adminLogin=asyncHandler(async(req,res)=>{
  const {email,password,admin_secret}=req.body;
  const normalized=normalizeEmail(email);
  if (!normalized) throw new ApiError(400,"Invalid email");
  const result=await beginAdminLogin({email:normalized,password,admin_secret});
  if(result.mfaRequired) return res.status(200).json(new ApiResponse(result,"Authenticator verification required"));
  return sendSession(res,result);
});
export const adminMfaVerify=asyncHandler(async(req,res)=>{
  const result=await verifyAdminLogin(req.body);
  if(result.replacementRequired) return res.status(200).json(new ApiResponse(result,"Set up a new authenticator"));
  return sendSession(res,result);
});
export const regenerateRecoveryCodes=asyncHandler(async(req,res)=>res.status(200).json(new ApiResponse(await regenerateAdminRecoveryCodes(req.user,req.body),"Recovery codes replaced")));
export const getAdminMfaStatus=asyncHandler(async(req,res)=>res.status(200).json(new ApiResponse(await adminMfaStatus(req.user))));
export const beginAdminMfaEnrollment=asyncHandler(async(req,res)=>res.status(200).json(new ApiResponse(await startAdminEnrollment(req.user,req.body.password))));
export const finishAdminMfaEnrollment=asyncHandler(async(req,res)=>sendSetupDone(res,await confirmAdminEnrollment(req.user,req.body)));
export const beginAdminMfaReplacement=asyncHandler(async(req,res)=>res.status(200).json(new ApiResponse(await startReplacement(req.body.recoveryTicket))));
export const finishAdminMfaReplacement=asyncHandler(async(req,res)=>sendSetupDone(res,await confirmReplacement(req.body)));

export const changeAdminPassword=asyncHandler(async(req,res)=>{
  const {curr_password,new_password}=req.body;
  if(typeof curr_password!=="string" || typeof new_password!=="string" || !curr_password || !new_password) throw new ApiError(400,"All fields are required");
  if(!isValidPassword(new_password)) throw new ApiError(400,"Invalid password format");
  if(new_password===curr_password) throw new ApiError(400,"New password must be different from current password");
  return sendSession(res,await changeAdminPasswordWithPolicy(req.user,req.body),"Admin password changed successfully");
});
