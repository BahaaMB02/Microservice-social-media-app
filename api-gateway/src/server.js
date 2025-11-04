require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Redis = require('ioredis');
const helmet = require('helmet');
const {rateLimit}=require('express-rate-limit')
const {RedisStore}=require('rate-limit-redis');
const logger = require('./utils/logger');
const proxy=require('express-http-proxy')
const errorHandler=require('./middleware/errorHandler');
const { validateToken } = require('./middleware/authMiddleware');

const app=express();
const PORT=process.env.PORT || 3000;

const redisClient=new Redis(process.env.REDIS_URL);

app.use(helmet());
app.use(cors());
app.use(express.json());

//rate limit
const ratelimit=rateLimit({
    windowMs:15*60*1000, //15 minutes
    max:100, //limit each IP to 100 requests per windowMs
    standardHeaders:true,
    legacyHeaders:false,
    handler:(req,res)=>{
        logger.warn(`Sensitive endpoint Rate Limit exceeded for IP: ${req.ip}`)
        res.status(429).json({
            success:false,
            message:'Too Many Requests'
        })
    },
    store:new RedisStore({
        sendCommand:(...args)=>redisClient.call(...args)
    })

})

app.use(ratelimit);

app.use((req, res, next) => {
    logger.info(`Received ${req.method} request to${req.url}`);
    logger.debug('Request Body:', req.body);
    next();
})


const proxyOptions={
    proxyReqPathResolver:(req)=>{
        return req.originalUrl.replace(/^\/v1/,"/api");
    },
    proxyErrorHandler:(err, res, next)=>{
        logger.error(`Proxy Error: ${err.message}`);
        res.status(500).json({
            message:'Internal Server Error',
            error:err.message
        });
    }
}

// Proxy to Identity Service

app.use('/v1/auth',proxy(process.env.IDENTITY_SERVICE_URL,{
    ...proxyOptions,
    proxyReqOptDecorator:(proxyReqOpts,srcReq)=>{
        proxyReqOpts.headers["Content-Type"]="application/json";
        return proxyReqOpts;
    },
    userResDecorator:(proxyRes,proxyResData,userReq,userRes)=>{
        logger.info(`Response recevied from Identity service ${proxyRes.statusCode}`)
        return proxyResData;
    }
 })
);

// Proxy to Post Service
app.use('/v1/posts',validateToken,proxy(process.env.POST_SERVICE_URL,{
    ...proxyOptions,
    proxyReqOptDecorator:(proxyReqOpts,srcReq)=>{
        proxyReqOpts.headers["Content-Type"]="application/json";
        proxyReqOpts.headers["x-user-id"]=srcReq.user.userId;

        return proxyReqOpts;
    },
    userResDecorator:(proxyRes,proxyResData,userReq,userRes)=>{
        logger.info(`Response recevied from Post service ${proxyRes.statusCode}`)
        return proxyResData;
    }
}))


// Proxy to media Service
app.use('/v1/media',validateToken,proxy(process.env.MEDIA_SERVICE_URL,{
    ...proxyOptions,
    proxyReqOptDecorator:(proxyReqOpts,srcReq)=>{
        proxyReqOpts.headers["x-user-id"]=srcReq.user.userId;
        if(!srcReq.headers['content-type'].startsWith('multipart/form-data')){
            proxyReqOpts.headers["Content-Type"]="application/json";
        }
        return proxyReqOpts;
    },
    userResDecorator:(proxyRes,proxyResData,userReq,userRes)=>{
        logger.info(`Response recevied from Media service ${proxyRes.statusCode}`)
        return proxyResData;
    },
    parseReqBody:false
}))

// Proxy to search Service
app.use('/v1/search',validateToken,proxy(process.env.SEARCH_SERVICE_URL,{
    ...proxyOptions,
    proxyReqOptDecorator:(proxyReqOpts,srcReq)=>{
        proxyReqOpts.headers["Content-Type"]="application/json";
        proxyReqOpts.headers["x-user-id"]=srcReq.user.userId;

        return proxyReqOpts;
    },
    userResDecorator:(proxyRes,proxyResData,userReq,userRes)=>{
        logger.info(`Response recevied from Search service ${proxyRes.statusCode}`)
        return proxyResData;
    }
}))



app.use(errorHandler); 

app.listen(PORT, () => {
    logger.info(`API Gateway running on port ${PORT}`);
    logger.info(`Identity service running on port ${process.env.IDENTITY_SERVICE_URL}`);
    logger.info(`Post service running on port ${process.env.POST_SERVICE_URL}`);
    logger.info(`Media service running on port ${process.env.MEDIA_SERVICE_URL}`);
    logger.info(`Search service running on port ${process.env.SEARCH_SERVICE_URL}`);
    logger.info(`redis Url running on port ${process.env.REDIS_URL}`);
});

//  unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    logger.error(`Unhandled Rejection at:, ${promise}, reason:, ${reason}`);
});