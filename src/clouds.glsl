precision highp float;
precision highp sampler3D;

uniform sampler3D volume;
uniform vec2 size;
uniform vec2 offset;
uniform float frame;
uniform vec3 sun;
uniform vec3 forward;
uniform vec3 right;
uniform vec3 up;
uniform vec2 lens;
uniform vec3 drift;
uniform float coverage;
uniform float density;
uniform float thickness;
uniform float scale;
uniform float detail;
uniform float height;
uniform float exposure;
uniform float haze;
uniform float cirrus;
uniform float towers;
uniform float quality;
uniform float warmth;
uniform float storm;
uniform float night;

out vec4 color;

vec4 noise3(vec3 p) { return textureLod(volume, p, 0.0); }
float sq(float x) { return x*x; }
float sat(float x) { return clamp(x,0.,1.); }
float random(vec2 p) {
  vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z+frame*.61803399);
}
float smax(float a, float b, float k) {
  return max(a,b)+sq(max(0.,k-abs(a-b)))*.25/k;
}

vec3 sunlight, skylight, bounce, horizon;
float cosSun, sunGlow, phase;

void atmosphere(vec3 rd) {
  float day = smoothstep(.005,.38,sun.y);
  float lowSun = 1.0 - day;
  float warm = sat(lowSun + warmth);
  sunlight = mix(vec3(1.5,.53,.19),vec3(1.21,1.155,1.06),1.-warm);
  skylight = mix(vec3(.114,.138,.267), vec3(.265,.44,.77),day);
  bounce = mix(vec3(.07,.043,.095), vec3(.092,.128,.23),day);
  cosSun = dot(sun,rd);
  sunGlow = exp((cosSun-1.)*4.);
  phase = .73 + .53*sunGlow + .4*pow(max(0.,-cosSun),3.);
  horizon = mix(mix(vec3(.67,.33,.28),vec3(1.7,.68,.23),sunGlow),
                vec3(.66,.825,1.08),day);
  if (storm > 0.) {
    sunlight = mix(sunlight, vec3(.40,.44,.50), storm);
    skylight = mix(skylight, vec3(.22,.25,.30), storm);
    horizon = mix(horizon,vec3(.56,.62,.66),storm);
    bounce *= 1.-.8*storm;
  }
  if (night > 0.) {
    sunlight = mix(sunlight,vec3(.117,.181,.32)*(1.+warmth*vec3(1.,.4,.1)),night);
    skylight = mix(skylight,vec3(.017,.026,.076),night);
    horizon = mix(horizon,vec3(.044,.071,.155),night);
    bounce = mix(bounce,vec3(.009,.014,.03),night);
  }
}

vec3 air(vec3 rd) {
  float day = smoothstep(.005,.38,sun.y);
  vec3 zenith = mix(vec3(.035,.043,.142),vec3(.001,.087,.29),day);
  float a = max(rd.y,0.);
  zenith = mix(zenith,vec3(.077,.103,.151),storm);
  zenith = mix(zenith,vec3(.0012,.0035,.023),night);
  float mass = exp(-a*5./haze);
  vec3 sky = mix(zenith,horizon,mass);
  sky += vec3(.000,.078,.17)*day*(1.-night)*(1.-storm)*exp(-sq((a-.32)*3.4));
  // Forward scattering around the sun and a soft solar disc.
  float l = max(0.,1.-cosSun);
  if (night > 0.) {
    vec3 cell = rd*118.;
    vec3 id = floor(cell);
    vec3 h = fract(id*vec3(.1031,.1030,.0973));
    h += dot(h,h.yzx+33.33);
    h = fract((h.xxy+h.yzz)*h.zyx);
    float star = smoothstep(.86,1.,h.y) * exp(-90.*dot(fract(cell)-h,fract(cell)-h));
    sky += star*smoothstep(.0,.47,a)*night*night;
    sky += sunlight * (.061*sunGlow + .12*exp(-l*21.) + .00037/(l+.00042))*night;
    float disc = (1.-smoothstep(.000158,.000187,l))*smoothstep(.80,1.,night);
    if(disc > .001) {
      vec3 surface = (rd-sun)*53.;
      float maria = smoothstep(.32,.61,noise3(surface*.28).r + .18*(noise3(surface*1.2).g-.5));
      float limb = sqrt(max(0.,1.-dot(surface,surface)));
      vec3 moon = vec3(1.25,1.46,1.67)*(.71+.29*limb)*(.49+.65*maria);
      sky = mix(sky,moon,disc);
    }
  }
  sky += sunlight * (.081*sunGlow + .12*exp(-l*15.) + .002/(l+.001))*(1.-night);
  sky += sunlight * (1.-smoothstep(.000015,.000028,l))*10.*(1.-smoothstep(0.,.1,night));

  // A higher sheet of stretched, broken ice clouds.
  vec2 uv = rd.xz/max(.03,rd.y);
  vec3 p = vec3(uv.x*.18+uv.y*.055,uv.y*.055,.47)-drift*.04;
  vec4 n = noise3(p);
  vec4 m = noise3(p*3.5+n.b*.14);
  float wisps = n.r + .45*m.r + .2*noise3(p*11.+m.b*.3).r + .12*noise3(p*31.).r;
  float veil = cirrus*smoothstep(.1,.36,a)*smoothstep(.85,1.4,wisps);
  sky = mix(sky,sunlight*.76+skylight*.2,veil);
  if (storm > 0.) {
    float layer = .47 + .28*noise3(vec3(uv*.18, .11)-drift*.02).r + .2*wisps;
    sky = mix(sky, layer*vec3(.22,.26,.31), storm*smoothstep(.0,.45,a));
  }
  return sky;
}

// Signed cloud shape in km. Broad updrafts merge into the stratocumulus deck.
float puff(vec3 p, vec3 c, vec3 r) {
  return (1.-length((p-c)/r))*min(r.x,r.y);
}
float shape(vec3 p, vec4 weather) {
  float sea = -.96 + (weather.r-.5)*1.65 + (weather.a-.5)*.68 - p.y;
  float banks = (weather.b-.6)*2.4 - .3 - abs(p.y+.47)*.93;
  float mass = smax(sea, banks + .13, .38);
  // Repeat the updrafts downwind, breaking up the pattern with the noise field.
  p.xz = mod(p.xz+vec2(8.,2.),vec2(16.,12.))-vec2(8.,2.);
  if (towers > 0.) {
    float core = puff(p, vec3(-1.41,.61,5.65),vec3(1.03,1.52,1.11));
    core = smax(core,puff(p,vec3(-2.35,.28,5.68),vec3(1.23,1.18,1.37)),.36);
    core = smax(core,puff(p,vec3(-.06,.17,5.74),vec3(.92,1.15,1.15)),.36);
    core = smax(core,puff(p,vec3(-1.66,-.44,4.42),vec3(1.58,1.15,1.09)),.35);
    core = smax(core,puff(p,vec3(.75,-.28,6.8),vec3(1.48,1.12,1.3)),.36);
    core = max(core,puff(p,vec3(5.15,.02,5.8),vec3(1.6,1.86,2.1)));
    core = max(core,puff(p,vec3(-4.6,-.12,4.5),vec3(1.04,1.12,1.47)));
    mass = smax(mass,core - (1.-towers)*2.,.36);
  }
  return mass + (coverage-.56)*1.82 - 1.12*sq(1.-smoothstep(.0,.39,coverage));
}

float field(vec3 pos, bool fine) {
  vec3 p = (pos-drift*vec3(1.,0.,1.))/vec3(scale,thickness,scale);
  vec4 weather = noise3(p*.058+vec3(.3,.14,.4));
  float d = shape(p,weather);
  if (d < -1.1) return d;
  vec3 q = p+vec3(0.,-drift.y,0.);
  vec4 a = noise3(q*.154);
  vec4 b = noise3(q*.297 + .075*a.b);
  d += 1.12*(a.g-.484) + (a.r-.5)*.71 + (b.g-.48)*.62;
  if (d < -.42 || d > .58) return d;
  vec3 w = q + .12*(b.bra-.5) + .065*(a.rgb-.5);
  vec4 c = noise3(w*.64);
  vec4 e = noise3(w*1.55 + c.bra*.085);
  d += (c.g-.49)*.34 + (c.r-.5)*.21 + (e.g-.48)*.17;
  if (!fine || abs(d) > .24) return d;
  vec3 t = w + .044*(e.bra-.5);
  vec4 f = noise3(t*3.83);
  vec4 g = noise3(t*9.14+f.bra*.07);
  float flake = (f.g-.5)*.117 + (g.r-.5)*.066 + (noise3(t*21.8).r-.5)*.036;
  return d + detail*(flake + (e.r-.5)*.095);
}
float liquid(float d) {
  return smoothstep(-.07,.18,d);
}

// Geometrically spaced taps resolve the silver lining as well as deep shadow.
// Successive scattering orders have a wider phase and lower attenuation.
vec3 scatter(vec3 p, float den, float jitter) {
  float optical = 0.;
  float stepLen = .038;
  float t = .008;
  for(int i=0;i<7;i++) {
    float ds = t + stepLen*(.32+.36*jitter);
    optical += liquid(field(p+sun*ds,false))*stepLen;
    t += stepLen;
    stepLen *= 1.84;
  }
  float tau = optical*density*13.;
  float light = exp(-tau)*phase + .41*exp(-tau*.27) + .21*exp(-tau*.065);
  float ao = liquid(field(p+vec3(0.,.32,0.),false));
  float sky = (.225+.23*exp(-tau*.115))*(1.-.58*ao);
  float powder = mix(.76,1.13,den);
  return sunlight*light*powder + skylight*sky + bounce*(.22+.33*den);
}

vec3 march(vec3 ro, vec3 rd, vec3 background, float jitter, out float proximity) {
  proximity = 0.;
  if (density <= 0. || coverage <= 0.) return background;
  float top = (4.2*thickness-ro.y)/rd.y;
  float nearT = max(.08, rd.y<0. ? top : 0.);
  float farT = rd.y>0.? min(38.,top) : 38.;
  float t = nearT;
  vec3 radiance = vec3(0.);
  float trans = 1.;
  float prev = 0.;
  for (int i=0; i<196; i++) {
    if(t >= farT || trans < .009) break;
    float ds = min(.39,.034+.0043*t+.00064*t*t) * quality;
    if(prev < -.18) ds += clamp(-prev-.18,0.,1.8)*.23*min(scale,thickness);
    vec3 p = ro + rd*(t+ds*jitter);
    float d = field(p,true);
    if(prev < -.18 && d > -.07) {
      // Back up to the cloud boundary if an empty-space step crossed it.
      ds = min(.39,.034+.0043*t+.00064*t*t)*quality;
      p = ro + rd*(t+ds*jitter);
      d = field(p,true);
    }
    prev = d;
    if (d > -.07) {
      float den = liquid(d);
      float opacity = 1.-exp(-den*density*ds*16.);
      vec3 lighting = scatter(p,den,fract(jitter*3.01+float(i)*.618));
      vec3 visibility = exp(-max(t-.75,0.)*vec3(.017,.023,.034)*haze*(1.+smoothstep(10.,34.,t)*1.45));
      vec3 attenuated = mix(horizon, lighting, visibility);
      radiance += trans*opacity*attenuated;
      proximity += trans*opacity/max(t,1.);
      trans *= 1.-opacity;
    }
    t += ds;
  }
  return radiance + trans*background;
}

void main() {
  vec2 uv = ((gl_FragCoord.xy+offset)/size*2.-1.)*lens;
  vec3 rd = normalize(forward + uv.x*right + uv.y*up);
  vec3 ro = vec3(0.,height,0.);
  atmosphere(rd);
  float proximity;
  vec3 col = march(ro,rd,air(rd),random(gl_FragCoord.xy),proximity);
  col *= exposure;
  // Smooth photographic shoulder above middle grey.
  vec3 highlights = max(col-.62,0.);
  col = min(col,.62) + .4*(1.-exp(-highlights*2.5));
  color = vec4(pow(max(col,0.),vec3(1./2.2)),proximity);
}
