const Media = require("../models/Media")
const { deleteMediaFormCloudinary } = require("../utils/cloudinary")

const handlePostDeleted= async(event)=>{
    console.log('enevteventevent', event)

    const {postId,mediaIds}=event

    try {
        const mediaToDelete= await Media.find({_id:{$in:mediaIds} })
        for(const media of mediaToDelete)
        {
            await deleteMediaFormCloudinary(media.publicId)
            await Media.findByIdAndDelete(media._id)

            logger.info(`Deleted media ${media._id} associated with this deleted post ${postId}`)
        }
       
        logger.info(`Processed deletion of media for post id ${postId}`)

    } catch (error) {
        
    }

}


module.exports={handlePostDeleted}