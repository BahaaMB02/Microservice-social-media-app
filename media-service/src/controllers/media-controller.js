const { uploadMediaToCloudinary } = require('../utils/cloudinary')
const logger=require('../utils/logger')
const Media=require('../models/Media')
const uploadMedia=async(req,res)=>{
    logger.info('Starting media upload')
    try {

        console.log(req.file,"reqfile testing");
        
        if(!req.file)
        {
            logger.error('No file found.Please add a file and try')
            return res.status(400).json({
                success:false,
                message:'No file found.Please add a file and try'
            })
        }

        const {originalname,mimetype,buffer}=req.file
        const userId=req.user.userId

        logger.info(`File details: name=${originalname}, type=${mimetype}`)
        logger.info('Uploading to cloudinary starting....')

        const cloudinaryUploadResult=await uploadMediaToCloudinary(req.file)
        logger.info(`Cloundinary upload successfully. Public Id - ${cloudinaryUploadResult.public_id}`)
        
        const newMedia=new Media({
            publicId:cloudinaryUploadResult.public_id,
            originalName: originalname,
            mimeType : mimetype,
            url:cloudinaryUploadResult.secure_url,
            userId
        })

        await newMedia.save()

        res.status(201).json({
            success:true,
            mediaId:newMedia,
            url:newMedia.url,
            message:"Media is uploaded successfully"
        })


    } catch (error) {
        logger.error(`Error uploadind media :${error} `);
        res.status(500).json({ message: 'Error uploadind media ' });
    }
}

module.exports={uploadMedia}