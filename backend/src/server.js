import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { connectDatabase } from './config/db.js'
import api from './routes/api.js'

const app=express()
app.disable('x-powered-by')
app.use(helmet())
app.use(cors({origin:process.env.CLIENT_URL||'http://localhost:5173',credentials:true}))
app.use('/api/payments/webhook',express.raw({type:'application/json',limit:'256kb'}))
app.use(express.json({limit:'1mb'}))
app.use(cookieParser())
app.use((req,res,next)=>{if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))req.body={};next()})
app.use('/api',rateLimit({windowMs:15*60*1000,limit:300,standardHeaders:true,legacyHeaders:false}))
app.get('/api/health',(req,res)=>res.json({status:'ok',service:'shopgenius-api'}))
app.use('/api',api)
app.use((req,res)=>res.status(404).json({message:'Route not found'}))
app.use((err,req,res,next)=>{console.error(err.message);if(err.name==='ValidationError')return res.status(400).json({message:'Please check the submitted details.'});if(err.name==='CastError')return res.status(400).json({message:'Invalid record id.'});if(err.code===11000)return res.status(409).json({message:'This record already exists.'});res.status(err.status||500).json({message:err.status?err.message:'Something went wrong. Please try again.'})})

const port=Number(process.env.PORT)||5000
if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32){console.error('JWT_SECRET must be set to at least 32 characters.');process.exit(1)}
connectDatabase().then(()=>app.listen(port,()=>console.log(`ShopGenius API listening on ${port}`))).catch((error)=>{console.error(`Unable to start API: ${error.message}`);process.exit(1)})
