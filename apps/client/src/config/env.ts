const env = {
    apiUrl: (()=>{
        let url = import.meta.env.VITE_API_URL;
        if (!url) {
            throw new Error("API_URL is not set");
        }
        if(url.endsWith("/")) {
            url = url.slice(0, -1);
        }
        else if(url.endsWith("/api") ) {
            url = url.slice(0, -4);
        }
        else if(url.endsWith("/api/")) {
            url = url.slice(0, -5);
        }
        return url+"/api";
    })(),
};

export default env;
