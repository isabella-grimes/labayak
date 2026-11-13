import { Module } from "@medusajs/framework/utils"
import HotelBookingModuleService from "./service"

export const HOTEL_BOOKING_MODULE = "hotel_booking"

export default Module(HOTEL_BOOKING_MODULE, {
  service: HotelBookingModuleService,
})

export { HotelBookingModuleService }
