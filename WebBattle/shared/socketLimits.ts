export const MAX_SOCKET_MESSAGE_BYTES=4096;
export const MAX_FLIGHT_SUBMISSION_BYTES=32768;

export function socketMessageAllowed(type:unknown,bytes:number){
 return bytes<=MAX_SOCKET_MESSAGE_BYTES||type==='flightSubmit'&&bytes<=MAX_FLIGHT_SUBMISSION_BYTES;
}

// Verb sorting is designed for a tap every 50 ms. Other actions retain the
// ordinary connection rate limit.
export function socketMessageCost(type:unknown){return type==='miniGameChoose'?.2:1;}
