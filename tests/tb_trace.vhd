library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use std.textio.all;
use work.lab_math.all;

entity tb_trace is
  generic (out_dir : string := "build");
end entity;

architecture compare of tb_trace is
  type seed_array is array(natural range <>) of word64;
  constant seeds : seed_array := (
    COURSE_SEED, x"0000000000000000", x"0000000000000001",
    x"8000000000000000", x"FFFFFFFFFFFFFFFF", x"0123456789ABCDEF"
  );
  type input_array is array(natural range <>) of natural;
  constant inputs : input_array := (6, 4, 9, 2, 2, 15, 7, 2, 10, 0, 14, 1, 3, 3, 6, 5);

  signal clk : std_logic := '0';
  signal load, en, rst : std_logic := '0';
  signal seed : word64 := COURSE_SEED;
  signal ring : word64;
  signal take : code21;
  signal valid : std_logic;
  signal lamps, mask : mask3;
  signal phase : unsigned(2 downto 0);
  signal count : unsigned(1 downto 0);
  signal sample, a, b, c : nibble := (others => '0');

  file ring_file : text open write_mode is out_dir & "/ring.csv";
  file light_file : text open write_mode is out_dir & "/traffic.csv";
  file min_file : text open write_mode is out_dir & "/minimum.csv";
begin
  clk <= not clk after 5 ns;
  ring_dut : entity work.ca_rng64 port map (clk, load, en, seed, ring, take, valid);
  light_dut : entity work.traffic_light port map (clk, rst, lamps, phase, count);
  min_dut : entity work.min_window port map (clk, rst, sample, a, b, c, mask);

  process
    variable ln : line;
    procedure banner(file destination : text; constant columns : string) is
      variable header : line;
    begin
      write(header, columns);
      writeline(destination, header);
    end procedure;

    function digit(bit_val : std_logic) return character is
    begin
      return std_logic'image(bit_val)(2);
    end function;
  begin
    banner(ring_file, "seed,edge,load,en,ring,residue,valid");
    banner(light_file, "edge,lamps,phase,count");
    banner(min_file, "edge,input,newest,middle,oldest,mask");

    for seed_index in seeds'range loop
      seed <= seeds(seed_index);
      for edge in 0 to 31 loop
        if edge = 0 then
          load <= '1';
          rst <= '1';
        else
          load <= '0';
          rst <= '0';
        end if;
        if edge mod 4 = 2 then en <= '0'; else en <= '1'; end if;
        sample <= to_unsigned(inputs(edge mod inputs'length), sample'length);
        wait until rising_edge(clk);
        wait for 1 ns; -- Observable post-edge values after combinational delta cycles.
        write(ln, to_hstring(seed));
        write(ln, ','); write(ln, edge);
        write(ln, ','); write(ln, digit(load));
        write(ln, ','); write(ln, digit(en));
        write(ln, ','); write(ln, to_hstring(ring));
        write(ln, ','); write(ln, to_integer(take));
        write(ln, ','); write(ln, digit(valid));
        writeline(ring_file, ln);

        if seed_index = 0 then
          write(ln, edge);
          write(ln, ','); write(ln, to_string(lamps));
          write(ln, ','); write(ln, to_integer(phase));
          write(ln, ','); write(ln, to_integer(count));
          writeline(light_file, ln);

          write(ln, edge);
          write(ln, ','); write(ln, to_integer(sample));
          write(ln, ','); write(ln, to_integer(a));
          write(ln, ','); write(ln, to_integer(b));
          write(ln, ','); write(ln, to_integer(c));
          write(ln, ','); write(ln, to_string(mask));
          writeline(min_file, ln);
        end if;
      end loop;
    end loop;
    report "Wrote GHDL traces for six seeds, traffic phases and sample window.";
    std.env.finish;
  end process;
end architecture;
