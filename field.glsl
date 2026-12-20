precision highp sampler3D;
uniform sampler3D volume;
uniform sampler2D previous;
uniform vec2 size, jitter;
uniform mat4 viewWorld;
uniform float power, iterations, twist, phase, blend, density, frequency, count;
uniform int kind,palette;
uniform bool draft;
out vec4 pixel;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float trap;
float field(vec3 p){
 trap=10.;
 float dr=1.,r=0.;
 vec3 z=p;
 if(kind==1){
   z*=3.4;
   vec3 c=z;
   for(int i=0;i<18;i++){
     if(float(i)>=iterations)break;
     z=2.*clamp(z,-1.,1.)-z;
     z.xy=turn(twist)*z.xy;
     float s=power*clamp(1./max(dot(z,z),.001),1.,4.);
     z=z*s+c; dr=dr*abs(s)+1.;
     trap=min(trap,abs(z.z));
   }
   return length(z)/dr/3.4;
 }
 if(kind==2){
   vec4 q=vec4(p,twist);
   for(int i=0;i<18;i++){
     r=max(length(q),.00001);
     if(r>4.||float(i)>=iterations)break;
     dr*=2.*r;
     trap=min(trap,abs(q.y));
     q=vec4(q.x*q.x-dot(q.yzw,q.yzw),2.*q.x*q.yzw)+vec4(power,.55,.24,.1);
   }
   return .5*r*log(r)/max(dr,.0001);
 }
 for(int i=0;i<18;i++){
   r=max(length(z),.000001);
   if(r>3.||float(i)>=iterations)break;
   trap=min(trap,abs(z.y));
   if(kind==3){
     if(z.x+z.y<0.)z.xy=-z.yx;
     if(z.x+z.z<0.)z.xz=-z.zx;
     if(z.y+z.z<0.)z.yz=-z.zy;
     z.xz=turn(twist)*z.xz;
     z=power*z-(power-1.)*vec3(.83,.72,.76)+.14*p;
     dr=power*dr+.14;
   }else{
     float a=acos(clamp(z.z/r,-1.,1.))*power;
     float b=atan(z.y,z.x+.0000001)*power+twist;
     float k=pow(r,power-1.);
     dr=k*power*dr+1.;
     z=r*k*vec3(sin(a)*cos(b),sin(a)*sin(b),cos(a))+p;
   }
 }
 return kind==3?(r-1.)/dr:.5*r*log(r)/dr;
}
vec3 renderRay(vec3 o,vec3 d,vec2 uv){
 vec3 bg=vec3(.018,.029,.044)+vec3(.048,.073,.091)*exp(-2.*dot(uv,uv));
 float b=dot(o,d),disc=b*b-dot(o,o)+5.;
 if(disc<0.)return bg;
 float t=max(0.,-b-sqrt(disc)),end=-b+sqrt(disc);
 vec3 p;float e;bool hit=false;
 for(int i=0;i<176;i++){
   if(t>end||(draft&&i>=76))break;
   e=max(.000012,t*.53/size.y);
   p=o+t*d;
   float h=field(p);
   if(h<e){hit=true;break;}
   t+=h*.83;
 }
 if(!hit)return bg;
 float orbit=trap;
 vec2 k=vec2(1,-1)*e;
 vec3 n=normalize(k.xyy*field(p+k.xyy)+k.yyx*field(p+k.yyx)+k.yxy*field(p+k.yxy)+k.xxx*field(p+k.xxx)+.00000001);
 vec3 v=n*mat3(viewWorld);
 float layer=mix(.5+dot(p,viewWorld[2].xyz)*.42,orbit*2.,blend)+phase;
 vec3 m=texture(volume,vec3(.5+.49*v.xy,fract(layer))).rgb;
 if(palette==1)m=m.brg;
 if(palette==2)m=m.grb;
 if(palette==3)m=vec3(dot(m,vec3(.3,.5,.2)));
 vec3 light=normalize(vec3(-.55,.78,.45));
 float ao=.36+.64*clamp(field(p+n*.07)/.07,0.,1.);
 if(!draft)ao*=.62+.38*clamp(field(p+n*.016)/.016,0.,1.);
 vec3 colour=m*(.48+.95*max(0.,dot(v,light)))*ao;
 colour+=.55*pow(max(0.,dot(reflect(mat3(viewWorld)*light,n),d)),24.)*ao;
 colour+=vec3(.15,.29,.32)*pow(1.-abs(dot(n,d)),3.)*ao;
 // Analytic mean of a sinusoidal RGB gradient over the last segment of the ray.
 float dist=max(.0,t-max(.0,length(o)-1.25));
 vec3 w=.5*frequency*d*dist;
 vec3 haze=.5+.5*cos((p-.5*dist*d)*frequency+vec3(0,2,4))*sin(abs(w)+.00001)/(abs(w)+.00001);
 return mix(colour,haze,1.-exp(-dist*density));
}
void main(){
 vec2 uv=(gl_FragCoord.xy+jitter-.5*size)/min(size.x,size.y);
 vec3 ray=mat3(viewWorld)*normalize(vec3(uv,-1.4));
 vec3 c=clamp(renderRay(viewWorld[3].xyz,ray,uv),0.,1.);
 if(count>0.)c=mix(texelFetch(previous,ivec2(gl_FragCoord.xy),0).rgb,c,1./(count+1.));
 pixel=vec4(c,1);
}
