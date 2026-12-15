// Offline diffuse radiance integrator. Requires a C++17 compiler.
// Geometry and source radiances come from bake.ts. No external scene files.
#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <thread>
#include <vector>
#include <chrono>
#include <stdexcept>

using namespace std;
constexpr float pi=3.14159265359f, infinity=1e24f;
struct V{
 float x=0,y=0,z=0;
 float at(int k)const{return k==0?x:k==1?y:z;}
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V operator*(float v)const{return {x*v,y*v,z*v};}
 V inverse()const{return {1.f/x,1.f/y,1.f/z};}
 float lum()const{return x*.27f+y*.64f+z*.09f;}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V unit(V v){return v*(1.f/sqrtf(max(1.e-25f,dot(v,v))));}
V vmin(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V vmax(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Box{
 V a={infinity,infinity,infinity},b={-infinity,-infinity,-infinity};
 void add(V p){a=vmin(a,p);b=vmax(b,p);}
 void merge(const Box& other){a=vmin(a,other.a);b=vmax(b,other.b);}
 float area()const{
  V v=b-a;
  return v.x<0?0.f:v.x*v.y+v.x*v.z+v.y*v.z;
 }
 float enter(V o,V inv,float limit)const{
  V l=(a-o)*inv,h=(b-o)*inv;
  V near=vmin(l,h),far=vmax(l,h);
  float s=max(max(near.x,near.y),max(near.z,0.f));
  float e=min(min(far.x,far.y),min(far.z,limit));
  return s<=e?s:infinity;
 }
};
struct Triangle{
 V a,u,v,rho,emit,n;
 V center()const{return a+(u+v)*(.3333333333f);}
 Box range()const{
  Box b;
  b.add(a);b.add(a+u);b.add(a+v);
  return b;
 }
 float hit(V origin,V d,float limit)const{
  V h=cross(d,v),s=origin-a;
  float det=dot(u,h);
  if(abs(det)<1.e-12f)return infinity;
  float inv=1.f/det,alpha=dot(s,h)*inv;
  if(alpha<0||alpha>1)return infinity;
  V q=cross(s,u);
  float beta=dot(d,q)*inv;
  if(beta<0||alpha+beta>1)return infinity;
  float t=dot(v,q)*inv;
  return t>.00015f&&t<limit?t:infinity;
 }
};
struct Node{Box b;int left=0,right=0,begin=0,end=0;};
vector<Triangle> faces;
vector<Node> tree;
int build(int start,int end,int depth){
 int i=int(tree.size());
 tree.emplace_back();
 Box box,centers;
 for(int k=start;k<end;k++){
  box.merge(faces[k].range());centers.add(faces[k].center());
 }
 tree[i].b=box;
 auto leaf=[&]{tree[i].begin=start;tree[i].end=end;return i;};
 if(end-start<=4||depth>=52)return leaf();
 // Binned surface-area heuristic keeps the narrow shadow returns and
 // tiny computer components from dominating every room query.
 constexpr int bins=16;
 int axis=-1;
 float cost=box.area()*(end-start-.95f),plane=0;
 for(int a=0;a<3;a++){
  float lo=centers.a.at(a),scale=centers.b.at(a)-lo;
  if(scale<1.e-6f)continue;
  struct Bucket{Box b;int n=0;};
  array<Bucket,bins> g{};
  for(int k=start;k<end;k++){
   auto& bucket=g[clamp(int(bins*(faces[k].center().at(a)-lo)/scale),0,bins-1)];
   bucket.b.merge(faces[k].range());bucket.n++;
  }
  Box l,r;
  int n=0,m=0;
  float prefix[bins]={};
  for(int k=0;k<bins-1;k++){
   l.merge(g[k].b);n+=g[k].n;prefix[k]=l.area()*n;
  }
  for(int k=bins-1;k>0;k--){
   r.merge(g[k].b);m+=g[k].n;
   float price=prefix[k-1]+r.area()*m;
   if(price<cost){cost=price;plane=lo+scale*float(k)/bins;axis=a;}
  }
 }
 if(axis<0)return leaf();
 int mid=int(partition(faces.begin()+start,faces.begin()+end,
  [&](const Triangle& f){return f.center().at(axis)<plane;})-faces.begin());
 if(mid==start||mid==end)return leaf();
 int left=build(start,mid,depth+1),right=build(mid,end,depth+1);
 tree[i].left=left;tree[i].right=right;
 return i;
}
const Triangle* closest(V p,V d,float& t){
 t=infinity;
 V inv=d.inverse();
 const Triangle* h=nullptr;
 struct Queue{int i;float distance;};
 Queue stack[64];
 int top=0;
 stack[top++]={0,0};
 while(top){
  const auto item=stack[--top];
  if(item.distance>=t)continue;
  const Node& node=tree[item.i];
  if(node.end){
   for(int i=node.begin;i<node.end;i++){
    auto& f=faces[i];
    float s=f.hit(p,d,t);
    if(s<t){t=s;h=&f;}
   }
  }else{
   int i=node.left,j=node.right;
   float a=tree[i].b.enter(p,inv,t),b=tree[j].b.enter(p,inv,t);
   if(a>b){swap(a,b);swap(i,j);}
   if(b<t)stack[top++]={j,b};
   if(a<t)stack[top++]={i,a};
  }
 }
 return h;
}
struct Sampler{
 uint32_t state;
 float next(){
  state=state*747796405u+2891336453u;
  uint32_t y=((state>>((state>>28u)+4u))^state)*277803737u;
  return float(((y>>22u)^y)>>8)*5.9604644775390625e-8f;
 }
 V diffuse(V n){
  V tangent=unit(cross(abs(n.x)>.83f?V{0,1,0}:V{1,0,0},n));
  V binormal=cross(n,tangent);
  float a=2*pi*next(),r=next();
  return n*sqrtf(1-r)+(tangent*cosf(a)+binormal*sinf(a))*sqrtf(r);
 }
};
V incoming(V p,V d,float& direct,Sampler& rng){
 V L{},weight{1,1,1};
 for(int bounce=0;bounce<=2;bounce++){
  float t;
  const auto* f=closest(p,d,t);
  if(!bounce)direct=t;
  if(!f)break;
  L=L+weight*f->emit;
  if(bounce==2||f->emit.x>3.f)break;
  weight=weight*f->rho;
  V n=f->n*(dot(f->n,d)>0?-1.f:1.f);
  p=p+d*t+n*.00043f;
  d=rng.diffuse(n);
 }
 return L;
}
int jobs;
template<class Fn>void run(int blocks, Fn f){
 atomic<int> row(0);
 vector<thread> pool;
 for(int i=0;i<jobs;i++)pool.emplace_back([&]{
  while(true){
   int k=row.fetch_add(1);
   if(k>=blocks)break;
   f(k);
  }
 });
 for(auto& worker:pool)worker.join();
}
struct Result{
 V rgb{},moment{};
 float sky=0;
 Result operator+(const Result& b)const{return {rgb+b.rgb,moment+b.moment,sky+b.sky};}
 Result operator*(float k)const{return {rgb*k,moment*k,sky*k};}
};
Result sample(V p,int count,uint32_t i,bool ground,float cell){
 Sampler rng{i*415317u+114785u};
 Result sum{};
 float start=rng.next()*2*pi;
 for(int j=0;j<count;j++){
  float u=(j+rng.next())/count, y=ground?sqrtf(u):2*u-1;
  float r=sqrtf(max(0.f,1-y*y)),angle=j*2.39996322972865f+start;
  V d={r*cosf(angle),y,r*sinf(angle)};
  V q=p;
  if(ground){
   q.x+=cell*(rng.next()-.5f);q.z+=cell*(rng.next()-.5f);
  }
  float t;
  V v=incoming(q,d,t,rng);
  float s=min(1.f,t*(ground?1.08f:1.59f));
  sum.sky+=s*(2-s);
  sum.rgb=sum.rgb+v;
  if(!ground)sum.moment=sum.moment+d*v.lum();
 }
 return sum*(1.f/count);
}
// A separable edge-aware filter suppresses Monte Carlo noise without
// averaging contact under a chair leg into the surrounding lit tiles.
void denoise(vector<Result>& data,int n,int stride,bool field){
 vector<Result> dest=data;
 run(int(data.size())/n,[&](int row){
  for(int j=0;j<n;j++){
   int i=(row/stride)*stride*n+(row%stride)+j*stride;
   Result center=data[i],sum=center;
   if(!center.sky)continue;
   float weight=1;
   int radius=field?1:3;
   for(int k=max(0,j-radius);k<=min(j+radius,n-1);k++)if(k!=j){
    auto a=data[i+(k-j)*stride];
    if(a.sky==0)continue;
    float t=abs(center.sky-a.sky)*(field?6.f:12.f);
    float delta=(field?.89f:.39f)*(j-k);
    float w=expf(-t*t-delta*delta);
    weight+=w;
    sum=sum+a*w;
   }
   dest[i]=sum*(1.f/weight);
   if(!field)dest[i].sky=dest[i].sky*.33f+center.sky*.67f;
  }
 });
 dest.swap(data);
}
int main(int argc,char** argv){
 if(argc!=15)throw runtime_error("Run through scripts/bake.ts");
 auto clock=[](){return chrono::steady_clock::now();};
 auto start=clock();
 auto elapsed=[&](){return chrono::duration<double>(clock()-start).count();};
 ifstream stream(argv[1],ios::binary);
 if(!stream)throw runtime_error("Missing mesh payload");
 Triangle tri;
 while(stream.read((char*)&tri,sizeof(V)*5)){
  tri.u=tri.u-tri.a;tri.v=tri.v-tri.a;
  V n=cross(tri.u,tri.v);
  if(dot(n,n)<1.e-19f)continue;
  tri.n=unit(n);
  faces.push_back(tri);
 }
 stream.close();
 jobs=atoi(argv[3]);
 const int X=atoi(argv[4]),Y=atoi(argv[5]),Z=atoi(argv[6]);
 int size=atoi(argv[7]),probes=atoi(argv[8]),rays=atoi(argv[9]);
 float radius=atof(argv[10]),height=atof(argv[11]);
 float dock=atof(argv[12]),door=atof(argv[13]),width=atof(argv[14]);
 float xy=radius*2/X;
 tree.reserve(faces.size());
 build(0,int(faces.size()),0);
 printf("%d CPU workers, %zu faces, %zu BVH nodes in %.2fs\n",jobs,faces.size(),tree.size(),elapsed());
 fflush(stdout);
 vector<Result> field(X*Y*Z),floor(size*size);
 run(Z*Y,[&](int block){
  int y=block%Y,z=block/Y;
  for(int x=0;x<X;x++){
   int i=x+block*X;
   V p={(x+.5f)*xy-radius,(y+.5f)*height/Y,(z+.5f)*xy-radius};
   if(p.z>radius&&(p.z<dock-.1f||p.z>door+.13f||abs(p.x)>width*.5f+.1f))continue;
   field[i]=sample(p,probes,uint32_t(i),false,xy);
  }
 });
 denoise(field,X,1,true);denoise(field,Y,X,true);denoise(field,Z,X*Y,true);
 printf("L1 grid complete in %.2fs\n",elapsed());fflush(stdout);
 float cell=radius*2/size;
 run(size,[&](int row){
  for(int x=0;x<size;x++){
   int i=x+row*size;
   V p={(x+.5f)*cell-radius,.014f,(row+.5f)*cell-radius};
   floor[i]=sample(p,rays,uint32_t(i+field.size()),true,cell);
  }
 });
 for(int i=0;i<2;i++){denoise(floor,size,1,false);denoise(floor,size,size,false);}
 // RGBA8 square-root radiance (range 0..4), then direction normalized
 // by the average luminance. Ground data uses the same transfer function.
 vector<uint8_t> packed;
 auto pack=[&](float x){packed.push_back(uint8_t(clamp(x*255.f+.5f,0.f,255.f)));};
 auto light=[&](const Result& s){
  pack(.5f*sqrtf(s.rgb.x));pack(.5f*sqrtf(s.rgb.y));pack(.5f*sqrtf(s.rgb.z));pack(s.sky);
 };
 for(auto& s:field)light(s);
 for(auto& s:field){
  auto d=s.moment*(.5f/(s.rgb.lum()+.012f));
  pack(.5f+d.x);pack(.5f+d.y);pack(.5f+d.z);pack(s.sky);
 }
 for(auto& s:floor)light(s);
 ofstream out(argv[2],ios::binary);
 uint32_t header[6]={0x32474c44u,uint32_t(X),uint32_t(Y),uint32_t(Z),uint32_t(size),uint32_t(packed.size())};
 out.write((char*)header,sizeof(header));
 out.write((char*)packed.data(),packed.size());
 if(!out)throw runtime_error("Cannot write lighting");
 printf("Floor and export complete in %.2fs\n",elapsed());
 return 0;
}
