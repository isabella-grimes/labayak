import { MedusaService } from "@medusajs/framework/utils"
import HotelBooking from "./models/hotel-booking"

class HotelBookingModuleService extends MedusaService({ HotelBooking }) {}

export default HotelBookingModuleService
