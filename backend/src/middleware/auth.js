import jwt from 'jsonwebtoken'
import { User } from '../models/index.js'
export async function authenticate(req,res,next) {
  try { const token=req.cookies?.token || req.get('authorization')?.replace(/^Bearer\s+/i,''); if(!token) return res.status(401).json({message:'Authentication required'}); const payload=jwt.verify(token,process.env.JWT_SECRET); req.user=await User.findById(payload.sub).select('name email role'); if(!req.user) return res.status(401).json({message:'Account not found'}); next() } catch { return res.status(401).json({message:'Invalid or expired session'}) }
}
export async function optionalAuthenticate(req,res,next) {
  try { const token=req.cookies?.token || req.get('authorization')?.replace(/^Bearer\s+/i,''); if(token){const payload=jwt.verify(token,process.env.JWT_SECRET);req.user=await User.findById(payload.sub).select('name email role')} next() } catch { next() }
}
export function requireAdmin(req,res,next) { if(req.user?.role!=='admin') return res.status(403).json({message:'Administrator access required'}); next() }
