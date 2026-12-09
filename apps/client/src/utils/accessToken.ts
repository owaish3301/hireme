let accessTokenKey:string | null;

export function setAccessToken(token:string){
    accessTokenKey = token;
}

export function getAccessToken(){
    return accessTokenKey;
}

export function removeAccessToken(){
    accessTokenKey = null;
}